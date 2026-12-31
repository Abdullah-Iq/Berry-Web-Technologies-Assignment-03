import { lazy, Suspense } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { PublicLayout } from "./components/layout/PublicLayout";
import { Empty, Spinner } from "./components/ui";
import { GuestOnly, Protected } from "./routes/guards";

// Each page loads only when it is visited, so heavy libraries do not slow the first visit.
const page = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const Home = page(() => import("./pages/public/Home"), "Home");
const About = page(() => import("./pages/public/About"), "About");
const Contact = page(() => import("./pages/public/Contact"), "Contact");
const Tutors = page(() => import("./pages/public/Tutors"), "Tutors");
const TutorDetail = page(() => import("./pages/public/TutorDetail"), "TutorDetail");
const Articles = page(() => import("./pages/public/Articles"), "Articles");
const ArticleDetail = page(() => import("./pages/public/Articles"), "ArticleDetail");
const SignIn = page(() => import("./pages/auth/SignIn"), "SignIn");
const SignUp = page(() => import("./pages/auth/SignUp"), "SignUp");
const ForgotPassword = page(() => import("./pages/auth/ForgotPassword"), "ForgotPassword");
const VerifyEmail = page(() => import("./pages/auth/VerifyEmail"), "VerifyEmail");
const CompleteProfile = page(() => import("./pages/auth/CompleteProfile"), "CompleteProfile");
const Dashboard = page(() => import("./pages/app/Dashboard"), "Dashboard");
const Bookings = page(() => import("./pages/app/Bookings"), "Bookings");
const BookingDetail = page(() => import("./pages/app/BookingDetail"), "BookingDetail");
const PaymentSuccess = page(() => import("./pages/app/PaymentSuccess"), "PaymentSuccess");
const Classroom = page(() => import("./pages/app/Classroom"), "Classroom");
const Messages = page(() => import("./pages/app/Messages"), "Messages");
const Planner = page(() => import("./pages/app/Planner"), "Planner");
const Settings = page(() => import("./pages/app/Settings"), "Settings");
const MyListings = page(() => import("./pages/app/MyListings"), "MyListings");
const ListingEditor = page(() => import("./pages/app/ListingEditor"), "ListingEditor");
const MyArticles = page(() => import("./pages/app/MyArticles"), "MyArticles");
const ArticleEditor = page(() => import("./pages/app/ArticleEditor"), "ArticleEditor");
const Overview = page(() => import("./pages/admin/Overview"), "Overview");
const AdminCategories = page(() => import("./pages/admin/Categories"), "Categories");
const admin = () => import("./pages/admin/Lists");
const [AdminUsers, AdminListings, AdminBookings, AdminReports, AdminInbox, AdminActivity] =
  ["Users", "Listings", "Bookings", "Reports", "Inbox", "Activity"].map((n) => page(admin, n));

const NotFound = () => (
  <div className="mx-auto max-w-xl px-4 py-20">
    <Empty title="We could not find that page" action={<Link to="/" className="font-bold text-rose-700">Go to the home page</Link>} />
  </div>
);

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        {/* Public */}
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="tutors" element={<Tutors />} />
          <Route path="tutors/:id" element={<TutorDetail />} />
          <Route path="articles" element={<Articles />} />
          <Route path="articles/:id" element={<ArticleDetail />} />
          <Route element={<GuestOnly />}>
            <Route path="signin" element={<SignIn />} />
            <Route path="signup" element={<SignUp />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
          </Route>
          <Route path="verify-email" element={<VerifyEmail />} />
          <Route path="complete-profile" element={<CompleteProfile />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Any signed-in user */}
        <Route element={<Protected />}>
          <Route element={<AppLayout />}>
            <Route path="app/messages/:id?" element={<Messages />} />
            <Route path="app/settings" element={<Settings />} />
          </Route>
        </Route>

        {/* Students and tutors */}
        <Route element={<Protected roles={["student", "tutor"]} />}>
          <Route element={<AppLayout />}>
            <Route path="app" element={<Dashboard />} />
            <Route path="app/bookings" element={<Bookings />} />
            <Route path="app/bookings/:id" element={<BookingDetail />} />
            <Route path="app/payments/success" element={<PaymentSuccess />} />
            <Route path="app/classroom/:id" element={<Classroom />} />
            <Route path="app/planner" element={<Planner />} />
          </Route>
        </Route>

        {/* Tutors */}
        <Route element={<Protected roles={["tutor"]} />}>
          <Route element={<AppLayout />}>
            <Route path="app/listings" element={<MyListings />} />
            <Route path="app/listings/:id" element={<ListingEditor />} />
            <Route path="app/articles" element={<MyArticles />} />
            <Route path="app/articles/:id" element={<ArticleEditor />} />
          </Route>
        </Route>

        {/* Admins */}
        <Route element={<Protected roles={["admin"]} />}>
          <Route path="admin" element={<AppLayout />}>
            <Route index element={<Overview />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="listings" element={<AdminListings />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="inbox" element={<AdminInbox />} />
            <Route path="activity" element={<AdminActivity />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
