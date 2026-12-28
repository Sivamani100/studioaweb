import { requireConsoleSession } from "@/lib/auth";
import { UiPreviewClient } from "@/components/UiPreviewClient";

export default async function UiPreviewPage() {
  await requireConsoleSession();
  return <UiPreviewClient />;
}
