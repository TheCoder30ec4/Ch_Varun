import { Link } from 'react-router-dom';
import Seo from '../components/seo/Seo';
import { privacyMeta } from '../components/seo/seoData';
import { getConsent, setConsent } from '../lib/analytics';

const UPDATED = '29 August 2026';
const CONTACT_EMAIL = 'varun30ec4@gmail.com';

export default function PrivacyPolicy() {
  const consent = getConsent();

  return (
    <div className="md-content" style={{ maxWidth: 760, margin: '0 auto', padding: '6rem var(--space-6) 6rem' }}>
      <Seo meta={privacyMeta()} />
      <h1>Privacy Policy</h1>
      <p style={{ color: 'var(--color-text-50)' }}>Last updated: {UPDATED}</p>

      <p>
        This is the personal portfolio site of Varun Chaduvula (“I”, “me”). This
        policy explains what data the site collects, why, and what you can do
        about it.
      </p>

      <h2>What is collected</h2>

      <h3>Analytics (only with your consent)</h3>
      <p>
        If you accept the cookie banner, each page view records:
      </p>
      <ul>
        <li><strong>IP address</strong></li>
        <li><strong>Approximate location</strong>: country, region, city, and timezone, derived from your IP by Cloudflare. This is city-level, never a precise or street-level location.</li>
        <li><strong>Network provider</strong> (ISP / organisation name)</li>
        <li><strong>Browser user agent</strong></li>
        <li><strong>Page visited, referring page, and time spent</strong></li>
        <li><strong>A random session identifier</strong> (see Cookies below)</li>
      </ul>
      <p>
        This is used only to understand how many people visit the site and which
        pages they read. It is not used to build advertising profiles, and it is
        never sold or shared with advertisers or data brokers.
      </p>

      <h3>Contact form</h3>
      <p>
        If you use the contact form, the name, email address, and message you
        submit are sent to my inbox so I can reply. They are used for nothing
        else.
      </p>

      <h2>Cookies and local storage</h2>
      <p>
        This site uses browser storage rather than traditional tracking cookies.
        No third-party advertising or cross-site tracking cookies are set.
      </p>
      <ul>
        <li><code>analytics_consent</code>: remembers your choice on the cookie banner so you are not asked repeatedly. Stored until you clear your browser data.</li>
        <li><code>analytics_session</code>: a random identifier that groups the pages you view in one visit. It contains no personal information and is erased when you close the tab.</li>
        <li><code>admin_token</code>: set only when I sign in to the private admin area. It is never set for ordinary visitors.</li>
      </ul>
      <p>
        If you decline, no analytics data is sent and the session identifier is
        removed.
      </p>

      <h2>Who processes this data</h2>
      <ul>
        <li><strong>Cloudflare</strong>: hosts the site and resolves the approximate location from your IP address.</li>
        <li><strong>My own server</strong>: runs the backend, the database and file storage, self-hosted with Coolify.</li>
        <li><strong>Google Analytics 4 (Google)</strong>: used only after you accept analytics cookies. It receives the pages you view, your IP address and device and browser details to produce traffic statistics. If you decline, it is never loaded.</li>
        <li><strong>Upstash</strong>: caches public site content. It holds no visitor data.</li>
      </ul>
      <p>These providers process data on my behalf as infrastructure; none of them receive it for their own marketing.</p>

      <h2>How long it is kept</h2>
      <p>
        Analytics records are retained for up to 12 months, then deleted.
        Contact form messages are kept in my email for as long as needed to
        handle the conversation.
      </p>

      <h2>Your rights</h2>
      <p>
        You can withdraw consent at any time using the button below, which stops
        further collection. You may also ask me to tell you what data is held
        about you, or to delete it — email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and I will action
        it. Depending on where you live (for example under the GDPR or India’s
        DPDP Act) these rights may be legally enforceable.
      </p>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', margin: '1.5rem 0' }}>
        <span style={{ fontSize: 13, color: 'var(--color-text-50)' }}>
          Current choice:{' '}
          <strong style={{ color: 'var(--color-text)' }}>
            {consent === 'granted' ? 'Accepted' : consent === 'denied' ? 'Declined' : 'Not set'}
          </strong>
        </span>
        <button
          onClick={() => { setConsent('denied'); location.reload(); }}
          style={{
            padding: '8px 16px', borderRadius: 9, cursor: 'pointer', fontSize: 13,
            background: 'transparent', color: 'var(--color-text-70)',
            border: '1px solid var(--color-border-light)',
          }}
        >
          Withdraw consent
        </button>
        <button
          onClick={() => { setConsent('granted'); location.reload(); }}
          style={{
            padding: '8px 16px', borderRadius: 9, cursor: 'pointer', fontSize: 13,
            fontWeight: 700, background: 'var(--color-accent)', color: '#000', border: 'none',
          }}
        >
          Accept analytics
        </button>
      </div>

      <h2>Contact</h2>
      <p>
        Questions about this policy: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>

      <p><Link to="/">← Back to the site</Link></p>
    </div>
  );
}
