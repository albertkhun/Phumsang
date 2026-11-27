import { Link } from 'react-router-dom';
import LegalPage from '../components/legal/LegalPage';
import { LEGAL } from '../utils/legal';

const mail = (email) => <a href={`mailto:${email}`}>{email}</a>;

const SECTIONS = [
  {
    id: 'about',
    title: 'About these terms',
    body: (
      <>
        <p>
          These Terms of Service (&ldquo;Terms&rdquo;) govern your use of {LEGAL.brand}, including the guest website, the owner
          portal and any booking made through them. {LEGAL.brand} is operated by {LEGAL.operator} (&ldquo;we&rdquo;, &ldquo;us&rdquo;).
        </p>
        <p>
          By browsing the site, creating an account, applying as a partner or making a booking, you agree to these Terms and to
          our <Link to="/privacy">Privacy Policy</Link>. If you do not agree, please do not use {LEGAL.brand}.
        </p>
      </>
    ),
  },
  {
    id: 'service',
    title: 'What we do',
    body: (
      <>
        <p>
          {LEGAL.brand} is an online marketplace that connects travellers with independent owners of floating homestays on
          Loktak Lake, Manipur. We list homestays, take bookings and collect an advance payment on the owner&apos;s behalf.
        </p>
        <p>
          <strong>The stay itself is provided by the homestay owner, not by us.</strong> Owners are responsible for their
          property, the accuracy of their listing, the services they offer and the conduct of their staff.
        </p>
      </>
    ),
  },
  {
    id: 'accounts',
    title: 'Accounts',
    body: (
      <ul>
        <li>You can book without an account. An account lets you see your bookings, cancel online, save favourites and apply as a partner.</li>
        <li>You must be at least 18 years old to create an account or make a booking. Minors may stay when the booking is made by an accompanying adult.</li>
        <li>Give accurate details, including a phone number the host can reach you on, and keep them up to date.</li>
        <li>Keep your password private. You are responsible for activity on your account. Tell us at once if you think it has been misused.</li>
        <li>We may suspend or close accounts that break these Terms, provide false information or misuse the platform.</li>
      </ul>
    ),
  },
  {
    id: 'bookings',
    title: 'Bookings and prices',
    body: (
      <ul>
        <li>Each date has a <strong>day stay</strong> and a <strong>night stay</strong>, booked separately. Prices are set by the owner, per person, per stay.</li>
        <li>The total, the advance and the balance are shown at checkout before you pay. The amounts on your booking confirmation are final.</li>
        <li>A booking is confirmed only after your advance payment succeeds. Until then the stay is not reserved for you, and an unpaid booking expires.</li>
        <li>If two travellers pay for the same stay at the same moment, only one booking can be confirmed. If yours is not, your advance is refunded in full (see section 6).</li>
        <li>Optional extras offered by the owner, such as kitchen use or boat pickup, are arranged and paid directly with the owner.</li>
      </ul>
    ),
  },
  {
    id: 'payments',
    title: 'Payments',
    body: (
      <ul>
        <li>
          <strong>Advance:</strong> paid online to {LEGAL.operator} through our payment partner PayU when you book. We never see
          or store your card, UPI or bank details.
        </li>
        <li>
          <strong>Balance:</strong> the rest of the booking amount is paid by you directly to the owner when you arrive. {LEGAL.operator} is
          not a party to that payment.
        </li>
        <li>
          <strong>Coupons:</strong> a valid coupon reduces the balance you pay at the homestay. It never reduces the advance. Coupons
          have their own limits and may be withdrawn at any time.
        </li>
        <li>All prices are in Indian Rupees (₹) and include any taxes the owner is required to charge, unless stated otherwise.</li>
      </ul>
    ),
  },
  {
    id: 'cancellations',
    title: 'Cancellations and refunds',
    body: (
      <>
        <p>
          <strong>Cancelling:</strong> if you booked while signed in, you can cancel a confirmed upcoming booking from{' '}
          <Link to="/bookings">My Bookings</Link>. If you booked without an account, email us at {mail(LEGAL.contactEmail)} with
          your booking ID and phone number.
        </p>
        <p>
          <strong>Refunds when you cancel:</strong> the advance confirms and holds the stay for you, so it is{' '}
          <strong>non-refundable when you cancel</strong> or do not arrive. Because you pay the balance at the homestay, you owe
          nothing further for a cancelled stay.
        </p>
        <p>
          <strong>Full refunds:</strong> you get your full advance back if we cannot confirm your booking (for example, the stay was
          taken by another payment, the payment amount did not match, or the payment arrived after the booking expired), or if the
          owner or {LEGAL.operator} cancels a confirmed booking.
        </p>
        <p>
          Refunds go back to your original payment method, usually within 5–7 business days of being issued. Your bank may take
          longer to show the money in your account.
        </p>
      </>
    ),
  },
  {
    id: 'guest-conduct',
    title: 'Your stay',
    body: (
      <ul>
        <li>Follow the owner&apos;s house rules, check-in times and safety instructions, including any instructions about boats and life jackets.</li>
        <li>Homestays on Loktak Lake are in a protected natural area. Do not litter, damage the phumdis or disturb wildlife.</li>
        <li>You are responsible for any damage you or your group cause to the property.</li>
        <li>Weather and lake conditions can change. The owner may delay or move boat transfers for safety.</li>
      </ul>
    ),
  },
  {
    id: 'owners',
    title: 'Homestay owners',
    body: (
      <>
        <p>If you list a homestay on {LEGAL.brand}, you also agree that:</p>
        <ul>
          <li>Your application, listing, photos, prices and availability are accurate, and you have the right to rent the property.</li>
          <li>You hold any licences or permissions your homestay needs and follow applicable laws, including safety and tax rules.</li>
          <li>You honour confirmed online bookings. Online bookings cannot be removed from your calendar.</li>
          <li>
            We keep a platform fee from each online advance (as set out in your partner agreement and Platform Settings, plus GST)
            and pay the rest of the advance to you. Payouts are made by UPI, bank transfer or cash and recorded in your portal.
          </li>
          <li>Coupon discounts are funded by {LEGAL.operator} or by you, depending on the coupon and your plan, as shown on each booking.</li>
          <li>Offline bookings you add yourself carry no platform fee.</li>
          <li>We may review, edit, hide or remove listings, and approve or reject partner applications, at our discretion.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable use',
    body: (
      <>
        <p>You must not:</p>
        <ul>
          <li>Make false or speculative bookings, or book on behalf of someone without their consent.</li>
          <li>Use another person&apos;s account or payment method.</li>
          <li>Upload content that is unlawful, misleading or infringes anyone&apos;s rights.</li>
          <li>Scrape, overload, probe or interfere with the site or its security.</li>
          <li>Use guest or owner contact details for anything other than the booking they relate to.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'content',
    title: 'Content and intellectual property',
    body: (
      <p>
        The {LEGAL.brand} name, logo, design and software belong to {LEGAL.operator}. Owners keep ownership of the photos and
        descriptions they upload, and grant us a non-exclusive, royalty-free licence to display and use them to promote their
        homestay and {LEGAL.brand}.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Liability',
    body: (
      <>
        <p>
          We work to keep listings accurate and the site available, but {LEGAL.brand} is provided &ldquo;as is&rdquo;. We are not
          responsible for the acts or omissions of owners or guests, the condition of a homestay, or events beyond our reasonable
          control such as weather, floods, strikes or government restrictions.
        </p>
        <p>
          To the extent the law allows, our total liability to you for any booking is limited to the amount you paid to{' '}
          {LEGAL.operator} for that booking. Nothing in these Terms limits any right you have under the Consumer Protection Act,
          2019 or other law that cannot be excluded.
        </p>
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: (
      <p>
        We may update these Terms from time to time. The date at the top of this page shows the latest version. Changes apply to
        bookings made after they are published; your existing bookings stay under the Terms in force when you made them.
      </p>
    ),
  },
  {
    id: 'law',
    title: 'Governing law',
    body: (
      <p>
        These Terms are governed by the laws of India. Any dispute will be subject to the exclusive jurisdiction of the courts at{' '}
        {LEGAL.jurisdiction}. Please contact us first; most issues can be resolved quickly.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact us',
    body: (
      <p>
        Questions about these Terms or a booking? Email {mail(LEGAL.contactEmail)}.
        <br />
        {LEGAL.operator} · {LEGAL.address}
      </p>
    ),
  },
];

export default function Terms() {
  return (
    <LegalPage
      eyebrow="Legal"
      title={<>Terms of <em>service</em></>}
      intro={
        <p>
          Please read these terms before you book. In short: you pay a small advance online to confirm your stay, pay the rest to
          your host when you arrive, and the advance is refunded only if the booking can&apos;t go ahead for reasons on our or the
          owner&apos;s side.
        </p>
      }
      sections={SECTIONS}
      related={{ to: '/privacy', label: 'Privacy Policy' }}
    />
  );
}
