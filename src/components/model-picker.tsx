import { ProviderPicker } from "@/components/provider-picker";

export function ModelPicker({ compact = false }: { compact?: boolean }) {
  return <ProviderPicker compact={compact} />;
}
