import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import { getClient } from "./db";
import { getUserByEmail, verifyPassword, verifyOtp, hashPassword } from "./auth";
import { getDb } from "./db";
import { COLLECTIONS } from "./db";
import { auditLog } from "./audit";

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: MongoDBAdapter(getClient(), {
    databaseName: process.env.MONGODB_DB_NAME ?? "repofixer",
    collections: {
      Users: COLLECTIONS.users,
      Accounts: COLLECTIONS.accounts,
      Sessions: COLLECTIONS.sessions,
      VerificationTokens: "verification_tokens",
    },
  }),
  // Credentials provider does not create DB sessions; use JWT so login works.
  // OAuth still uses adapter for users/accounts; session is in cookie.
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: {
    signIn: "/auth/login",
    error: "/auth/error",
  },
  providers: [
    Credentials({
      id: "credentials",
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        oneTimeCode: { label: "Code", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email) return null;
        const email = String(credentials.email).toLowerCase();
        if (credentials.oneTimeCode) {
          const code = String(credentials.oneTimeCode).trim();
          const user = await verifyOtp(email, code);
          if (!user) return null;
          await auditLog(user._id.toString(), "login_otp");
          return { id: user._id.toString(), email: user.email, emailVerified: user.emailVerified, name: user.name, image: user.image };
        }
        const password = credentials.password ? String(credentials.password) : null;
        if (!password) return null;
        const user = await getUserByEmail(email);
        if (!user || !user.passwordHash) return null;
        const valid = await verifyPassword(password, user.passwordHash);
        if (!valid) return null;
        await auditLog(user._id.toString(), "login");
        return { id: user._id.toString(), email: user.email, emailVerified: user.emailVerified, name: user.name, image: user.image };
      },
    }),
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID!,
      clientSecret: process.env.AUTH_GITHUB_SECRET!,
      allowDangerousEmailAccountLinking: true,
    }),
    Google({
      clientId: process.env.AUTH_GOOGLE_ID!,
      clientSecret: process.env.AUTH_GOOGLE_SECRET!,
      allowDangerousEmailAccountLinking: true,
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "credentials") return true;
      if (account?.provider === "github" || account?.provider === "google") {
        const db = await getDb();
        const existing = await db.collection(COLLECTIONS.users).findOne({ email: user.email });
        if (existing) await auditLog((existing as { _id: { toString(): string } })._id.toString(), "login");
        return true;
      }
      return true;
    },
    async jwt({ token, user, account }) {
      if (user?.id) token.sub = user.id;
      if (user?.email) token.email = user.email;
      if (account?.provider === "credentials" && user) {
        token.sub = user.id;
        token.email = user.email;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? session.user.id;
        if (token.email) session.user.email = token.email;
      }
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (user.id) await auditLog(user.id, "signup");
    },
  },
});

export async function createUserWithPassword(email: string, password: string) {
  const hashed = await hashPassword(password);
  const db = await getDb();
  const { insertedId } = await db.collection(COLLECTIONS.users).insertOne({
    email: email.toLowerCase(),
    emailVerified: null,
    passwordHash: hashed,
    name: null,
    image: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return insertedId.toString();
}
