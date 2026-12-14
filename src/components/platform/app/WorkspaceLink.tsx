import Link from "next/link";
import { DreamActionLink } from "./DreamDialogs";
export function WorkspaceLink(props: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return props.href.startsWith("/app/dream-book?") ? (
    <DreamActionLink {...props} />
  ) : (
    <Link {...props} prefetch={false} />
  );
}
