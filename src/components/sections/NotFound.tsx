import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <main className="page-width grid min-h-screen place-items-center py-32 text-center">
      <div>
        <p className="eyebrow">404</p>
        <h1 className="display mt-4 text-5xl sm:text-7xl">Page not found</h1>
        <p className="mx-auto mt-6 max-w-md text-pretty text-lg text-ink-soft sm:text-xl/8">
          Sorry, we couldn’t find the page you’re looking for.
        </p>
        <div className="mt-10 flex justify-center">
          <Link to="/" className="primary-action">
            <span aria-hidden="true">&larr;</span> Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
