import { Link } from "react-router-dom";

const CONTACT = "joynelsoninfo@gmail.com";
const UPDATED = "December 2026";

export default function Privacy() {
  return (
    <div className="prose">
      <h2>Privacy</h2>
      <p className="muted">Last updated {UPDATED}. This is a summary of how CompSearch handles your information.</p>

      <h3>What we keep on our server</h3>
      <p>Only if you make an account:</p>
      <ul>
        <li>Your email address</li>
        <li>Your password, scrambled so nobody can read it, not even us</li>
        <li>Your class, state, birth year and birth month</li>
        <li>The lists of competitions you saved, applied to, or hid</li>
      </ul>
      <p>We ask for these only to show you the right competitions, like the Age fits tag.</p>

      <h3>What stays in your browser only</h3>
      <ul>
        <li>The birth year and month you pick on the home page when you are not logged in</li>
        <li>Your view history</li>
        <li>Your login, so you stay logged in</li>
        <li>A small note that remembers whether to show the tour</li>
      </ul>
      <p>These are saved on your own device and are not sent to us, except your login, which proves who you are.</p>

      <h3>Reports</h3>
      <p>If you tap Report a mistake, we keep your message, the competition it is about, and the date. We do not link it to your account.</p>

      <h3>What we do not do</h3>
      <ul>
        <li>We do not sell or share your information.</li>
        <li>We do not show ads.</li>
        <li>We do not use tracking or analytics tools.</li>
      </ul>
      <p>Our hosting provider may keep standard server records, such as your internet address, for a short time to keep the site safe and working.</p>

      <h3>Deleting your information</h3>
      <p>
        Open your <Link to="/profile">Profile</Link> and choose Delete my account. We then permanently remove your email,
        details and lists from our server. You can also clear your browser data at any time.
      </p>

      <h3>If you are under 18</h3>
      <p>
        Many students who use CompSearch are under 18. Please ask a parent, guardian or teacher before you make an account.
        You can also use the site without an account.
      </p>

      <h3>About the competition information</h3>
      <p>
        We try to check every competition on the organizer's own page, and each one shows when it was last checked.
        Details can still change or be wrong. Always confirm on the official page before you apply, and use Report a mistake
        if something looks off. Cards marked To check have not been verified yet.
      </p>

      <h3>Questions</h3>
      <p>
        Write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </p>
    </div>
  );
}