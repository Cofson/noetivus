import { StringDecoder } from "node:string_decoder";
export async function* boundedJsonl(
  stream,
  { maxLine = 8 * 1024 * 1024, maxTotal = 64 * 1024 * 1024 } = {},
) {
  let pending = "",
    total = 0;
  const decoder = new StringDecoder("utf8");
  for await (const chunk of stream) {
    const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += b.length;
    if (total > maxTotal) throw Error("Stream too large");
    pending += decoder.write(b);
    let i;
    while ((i = pending.indexOf("\n")) >= 0) {
      const line = pending.slice(0, i);
      pending = pending.slice(i + 1);
      if (Buffer.byteLength(line) > maxLine) throw Error("Event too large");
      if (line.trim()) yield JSON.parse(line);
    }
    if (Buffer.byteLength(pending) > maxLine) throw Error("Event too large");
  }
  pending += decoder.end();
  if (Buffer.byteLength(pending) > maxLine) throw Error("Event too large");
  if (pending.trim()) yield JSON.parse(pending);
}
