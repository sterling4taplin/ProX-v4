// Turn a YouTube or Vimeo link into a privacy-friendly embed URL (or null).

export function embedUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, "");
  const idOk = (id: string | undefined | null) => (id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null);

  if (host === "youtu.be") {
    const id = idOk(url.pathname.slice(1).split("/")[0]);
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const id =
      parts[0] === "watch" ? idOk(url.searchParams.get("v"))
      : ["embed", "shorts", "live", "v"].includes(parts[0]) ? idOk(parts[1])
      : null;
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const i = parts[0] === "video" ? 1 : 0;
    const id = parts[i] && /^\d+$/.test(parts[i]) ? parts[i] : null;
    if (!id) return null;
    // Unlisted Vimeo links carry a privacy hash: vimeo.com/123/abc or ?h=abc
    const hash = url.searchParams.get("h") ?? (parts[i + 1] && /^[a-f0-9]+$/i.test(parts[i + 1]) ? parts[i + 1] : null);
    return `https://player.vimeo.com/video/${id}${hash ? `?h=${hash}` : ""}`;
  }
  return null;
}
