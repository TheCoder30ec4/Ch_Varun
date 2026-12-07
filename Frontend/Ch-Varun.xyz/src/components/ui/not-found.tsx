import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="notfound-fullpage">
      <p className="notfound-page__code" aria-hidden="true">404</p>
      <h1 className="notfound-page__title">Nothing at this address</h1>
      <p className="notfound-page__subtitle">
        The link may be old or mistyped. The homepage has everything that is here.
      </p>
      <Link className="notfound-page__btn" to="/">
        Back to the homepage
      </Link>
    </main>
  );
}
