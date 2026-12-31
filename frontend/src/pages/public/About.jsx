import { Link } from "react-router-dom";
import { buttonClass } from "../../components/ui";

export const About = () => (
  <div className="mx-auto max-w-3xl px-4 py-16">
    <h1 className="text-4xl font-black">Good teaching should be easy to find</h1>
    <div className="mt-6 space-y-5 text-lg leading-8 text-slate-600">
      <p>Students often find tutors through word of mouth. Prices are unclear, timings clash, and there is no simple way to know who teaches well.</p>
      <p>Tutors have the opposite problem. They juggle phone calls, paper diaries and late payments when they would rather be teaching.</p>
      <p>Berry brings both sides together. Students search by what they need, see real availability and honest reviews, and pay securely. Tutors manage their lessons, students and learning material in one place.</p>
    </div>
    <h2 className="mt-12 text-2xl font-black">How we keep it safe</h2>
    <ul className="mt-4 list-disc space-y-2 pl-6 leading-7 text-slate-600">
      <li>Everyone verifies their email before they can book, teach or chat.</li>
      <li>Only students who finished a lesson can review it.</li>
      <li>Card details go straight to the payment company. Berry never sees them.</li>
      <li>Admins review every report and can remove listings or accounts.</li>
    </ul>
    <Link to="/tutors" className={`${buttonClass("primary")} mt-10`}>Find a tutor</Link>
  </div>
);
