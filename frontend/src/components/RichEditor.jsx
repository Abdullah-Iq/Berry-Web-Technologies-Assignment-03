import { CKEditor } from "@ckeditor/ckeditor5-react";
import {
  BlockQuote, Bold, ClassicEditor, Essentials, Heading, Image, ImageCaption, ImageStyle, ImageToolbar, ImageUpload, Italic, Link, List,
  Paragraph, Table, TableToolbar, Underline,
} from "ckeditor5";
import "ckeditor5/ckeditor5.css";
import { uploadFile } from "../config/api";

// Sends images dropped into the editor to Berry's own upload endpoint.
function uploadPlugin(editor) {
  editor.plugins.get("FileRepository").createUploadAdapter = (loader) => ({
    upload: async () => ({ default: (await uploadFile(await loader.file, "article")).url }),
    abort: () => {},
  });
}
const config = {
  licenseKey: "GPL",
  plugins: [Essentials, Paragraph, Heading, Bold, Italic, Underline, Link, List, BlockQuote, Table, TableToolbar, Image, ImageCaption, ImageStyle, ImageToolbar, ImageUpload],
  extraPlugins: [uploadPlugin],
  toolbar: ["undo", "redo", "|", "heading", "|", "bold", "italic", "underline", "link", "|", "bulletedList", "numberedList", "blockQuote", "insertTable", "uploadImage"],
  image: { toolbar: ["imageTextAlternative", "toggleImageCaption", "imageStyle:inline", "imageStyle:block"] },
  table: { contentToolbar: ["tableColumn", "tableRow", "mergeTableCells"] },
  heading: {
    options: [
      { model: "paragraph", title: "Paragraph", class: "ck-heading_paragraph" },
      { model: "heading2", view: "h2", title: "Heading", class: "ck-heading_heading2" },
      { model: "heading3", view: "h3", title: "Subheading", class: "ck-heading_heading3" },
    ],
  },
};

/** initialValue is read once, when the editor opens. */
export const RichEditor = ({ initialValue, onChange }) => (
  <div className="mt-1.5 font-normal">
    <CKEditor editor={ClassicEditor} config={config} data={initialValue} onChange={(_event, editor) => onChange(editor.getData())} />
  </div>
);
