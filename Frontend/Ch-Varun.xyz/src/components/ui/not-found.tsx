import { Link } from 'react-router-dom';
import NoIndex from '../seo/NoIndex';

export default function NotFound() {
  return (
    <main className="notfound-fullpage">
      <NoIndex title="Not found | Ch Varun" />
      <p className="notfound-page__code" aria-hidden="true">404</p>
      <h1 className="notfound-page__title">Out of bounds</h1>
      <p className="notfound-page__subtitle">
        That link went past the paddle.
      </p>
      <Link className="notfound-page__btn" to="/">
        Back to the homepage
      </Link>
    </main>
  );
}
