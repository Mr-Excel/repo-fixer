import {
  Github,
  FolderGit2,
  MessageSquare,
  Bug,
  ListChecks,
  Cloud,
  CloudCog,
  Server,
  Bot,
  Key,
  Lock,
} from "lucide-react";

export const VAULT_CATEGORIES = [
  { id: "github", label: "GitHub", icon: Github },
  { id: "gitlab", label: "GitLab", icon: FolderGit2 },
  { id: "bitbucket", label: "Bitbucket", icon: FolderGit2 },
  { id: "slack", label: "Slack", icon: MessageSquare },
  { id: "jira", label: "Jira", icon: Bug },
  { id: "linear", label: "Linear", icon: ListChecks },
  { id: "aws", label: "AWS", icon: Cloud },
  { id: "gcp", label: "GCP", icon: CloudCog },
  { id: "azure", label: "Azure", icon: Server },
  { id: "openai", label: "OpenAI", icon: Bot },
  { id: "groq", label: "Groq", icon: Bot },
  { id: "anthropic", label: "Anthropic", icon: Bot },
  { id: "other", label: "Other", icon: Key },
] as const;

export function getCategoryIcon(categoryId: string) {
  const c = VAULT_CATEGORIES.find((x) => x.id === categoryId);
  return c ? c.icon : Lock;
}
