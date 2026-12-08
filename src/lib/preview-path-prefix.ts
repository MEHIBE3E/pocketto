export function previewPathRewrite() {
  return {
    input: ({ url }: { url: URL }) => url,
    output: ({ url }: { url: URL }) => url,
  };
}
