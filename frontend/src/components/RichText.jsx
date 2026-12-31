import DOMPurify from "dompurify";

/** Shows CKEditor content. DOMPurify removes scripts, so a saved article can never run code. */
export const RichText = ({ html }) => (
  <div className="prose-berry break-words" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />
);
