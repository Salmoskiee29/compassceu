import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/** Turns a YouTube/Vimeo address into its embed address, or null. */
function videoEmbed(url: string) {
  const yt = url.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,20})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/^https:\/\/(?:www\.)?vimeo\.com\/(\d+)/);
  return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : null;
}

const components: Components = {
  h1: ({ children }) => <h2 className="mt-8 font-display text-2xl font-bold text-navy">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-8 font-display text-2xl font-bold text-navy">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-6 text-lg font-semibold text-navy">{children}</h3>,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-6">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 pl-6">{children}</ol>,
  blockquote: ({ children }) => <blockquote className="rounded-r-lg border-l-4 border-brand bg-surface px-4 py-3">{children}</blockquote>,
  table: ({ children }) => (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="bg-surface px-3 py-2 font-semibold">{children}</th>,
  td: ({ children }) => <td className="border-t border-line px-3 py-2 align-top">{children}</td>,
  img: ({ src, alt }) => (
    // eslint-disable-next-line @next/next/no-img-element -- uploaded by admins, size unknown
    <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" className="my-2 max-w-full rounded-xl border border-line" />
  ),
  a: ({ href = "", children }) => {
    const embed = videoEmbed(href);
    if (embed) {
      return (
        <iframe
          src={embed}
          title={typeof children === "string" ? children : "Video"}
          className="my-2 aspect-video w-full rounded-xl border border-line"
          allow="fullscreen; picture-in-picture; encrypted-media"
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
        />
      );
    }
    if (/\.mp4(\?|$)/i.test(href)) return <video src={href} controls preload="metadata" className="my-2 w-full rounded-xl border border-line" />;
    const external = /^https?:/.test(href);
    return (
      <a href={href} className="font-medium text-brand underline" {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {/\.pdf(\?|$)/i.test(href) && "📄 "}
        {children}
      </a>
    );
  },
  hr: () => <hr className="border-line" />,
};

/** Lesson text. Raw HTML in the source is shown as text, never run. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="space-y-4 leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
