export function saveFile(
  text: string,
  name: string,
  type = "text/plain;charset=utf-8",
) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export async function parseSpec(raw: string) {
  if (new Blob([raw]).size > 5242880)
    throw Error("Select a JSON or YAML file up to 5 MiB.");
  try {
    return JSON.parse(raw);
  } catch {
    try {
      return (await import("yaml")).parse(raw, { maxAliasCount: 20 });
    } catch {
      throw Error(
        "Could not read the file. Choose valid OpenAPI JSON or YAML.",
      );
    }
  }
}
