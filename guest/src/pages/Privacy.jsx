import { Link } from 'react-router-dom';
import LegalPage from '../components/legal/LegalPage';
import { LEGAL } from '../utils/legal';

const mail = (email) => <a href={`mailto:${email}`}>{email}</a>;

const SECTIONS = [
  {
    id: 'scope',
    title: 'Who we are',
    body: (
      <p>
        {LEGAL.operator} runs {LEGAL.brand}, a booking platform for floating homestays on Loktak Lake. This policy explains what
        personal data we collect when you use our guest website or owner portal, why we collect it, and the choices you have. We
        process your data in line with the Digital Personal Data Protection Act, 2023 and the Information Technology Act, 2000.
      </p>
    ),
  },
  {
    id: 'collect',
    title: 'What we collect',
    body: (
      <ul>
        <li>
          <strong>Account details:</strong> your name, email address, phone number and password. Passwords are stored only as a
          secure hash; we cannot read them.
        </li>
        <li>
          <strong>Google sign-in:</strong> if you sign in with Google, we receive your name, email address, profile photo and a
          Google account ID. We do not get your Google password or access to anything else in your Google account.
        </li>
        <li>
          <strong>Booking details:</strong> the name and phone number on the booking, number of guests, dates and stays booked,
          amounts, any coupon used, and the booking&apos;s status.
        </li>
        <li>
          <strong>Payment records:</strong> PayU transaction IDs, payment mode and payment status. Your card, UPI and bank details
          are entered on PayU and never reach us.
        </li>
        <li>
          <strong>Partner applications:</strong> your name, contact number, email, homestay name, location and the photos you upload.
        </li>
        <li>
          <strong>Owners:</strong> homestay listings, photos, prices, calendars, offline bookings you enter, your plan, and payout
          records such as method and reference.
        </li>
        <li>
          <strong>Activity:</strong> homestays you save as favourites, and basic technical data such as your IP address, which our
          servers use for security and to limit abuse.
        </li>
      </ul>
    ),
  },
  {
    id: 'use',
    title: 'How we use it',
    body: (
      <ul>
        <li>To create and secure your account and sign you in.</li>
        <li>To take, confirm and manage your bookings, including payments, cancellations and refunds.</li>
        <li>To let your host contact you about your stay, and to let you contact your host.</li>
        <li>To review partner applications and set up owner accounts.</li>
        <li>To calculate and record platform fees and owner payouts, and to meet tax and accounting duties.</li>
        <li>To send you service messages about your booking or application. We do not send marketing without your consent.</li>
        <li>To prevent fraud, investigate misuse and keep the platform running.</li>
      </ul>
    ),
  },
  {
    id: 'share',
    title: 'Who we share it with',
    body: (
      <>
        <p>We do not sell your personal data. We share it only where needed to run the service:</p>
        <ul>
          <li>
            <strong>Your host:</strong> the homestay owner sees the guest name, phone number, number of guests and dates for bookings
            at their homestay.
          </li>
          <li>
            <strong>PayU</strong> processes advance payments and refunds.
          </li>
          <li>
            <strong>Google</strong> provides sign-in and the maps shown on homestay pages.
          </li>
          <li>
            <strong>Cloudinary</strong> stores the photos uploaded for homestays and partner applications.
          </li>
          <li>
            <strong>Resend</strong> sends account emails, such as the link to set up an owner account.
          </li>
          <li>Our hosting and database providers, who store data on our behalf.</li>
          <li>Government or law-enforcement authorities when the law requires it.</li>
        </ul>
        <p>Each of these providers handles your data under its own privacy terms and only for the purpose we use it for.</p>
      </>
    ),
  },
  {
    id: 'location',
    title: 'Homestay locations',
    body: (
      <p>
        To protect owners&apos; privacy, guests browsing the site see a homestay&apos;s location only to within about one kilometre.
        Your host can share exact directions once you have booked.
      </p>
    ),
  },
  {
    id: 'storage',
    title: 'Cookies and local storage',
    body: (
      <p>
        We do not use advertising or tracking cookies. When you sign in, your browser&apos;s local storage keeps a sign-in token and
        your basic profile so you stay signed in. Logging out removes them. Our pages load fonts from Google Fonts and maps from
        Google Maps, which may receive your IP address.
      </p>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep it',
    body: (
      <p>
        We keep your account data while your account is open. Booking and payment records are kept for as long as tax, accounting and
        legal rules require, usually up to 8 years. Rejected partner applications are deleted when no longer needed. When data is no
        longer required, we delete or anonymise it.
      </p>
    ),
  },
  {
    id: 'security',
    title: 'Security',
    body: (
      <p>
        Data is sent over encrypted connections (HTTPS), passwords are hashed, and access to admin tools is limited to authorised
        Phumsang staff. No system is perfectly secure, so please use a strong password and tell us at once if you suspect
        unauthorised access to your account.
      </p>
    ),
  },
  {
    id: 'rights',
    title: 'Your rights',
    body: (
      <>
        <p>You can:</p>
        <ul>
          <li>See and update your name and phone number from your <Link to="/profile">profile</Link>.</li>
          <li>Ask for a summary of the personal data we hold about you.</li>
          <li>Ask us to correct, complete or delete your data, or close your account.</li>
          <li>Withdraw consent you have given, without affecting processing already done.</li>
          <li>Nominate someone to exercise these rights for you in case of death or incapacity.</li>
          <li>Raise a complaint with our Grievance Officer, and then with the Data Protection Board of India.</li>
        </ul>
        <p>
          Email {mail(LEGAL.contactEmail)} to make a request. We may need to verify your identity, and we may keep some records
          where the law requires us to, such as completed bookings and payments.
        </p>
      </>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: (
      <p>
        {LEGAL.brand} is for adults. We do not knowingly collect data from anyone under 18. Children may stay when an adult makes the
        booking. If you believe a child has given us their data, contact us and we will delete it.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: (
      <p>
        We may update this policy as the service changes. The date at the top of the page shows the latest version. For significant
        changes we will tell signed-in users on the site or by email.
      </p>
    ),
  },
  {
    id: 'grievance',
    title: 'Contact and grievance officer',
    body: (
      <p>
        For privacy questions or complaints, contact our {LEGAL.grievanceOfficer} at {mail(LEGAL.grievanceEmail)}. We will
        acknowledge your complaint within 48 hours and aim to resolve it within 30 days.
        <br />
        {LEGAL.operator} · {LEGAL.address}
      </p>
    ),
  },
];

export default function Privacy() {
  return (
    <LegalPage
      eyebrow="Legal"
      title={<>Privacy <em>policy</em></>}
      intro={
        <p>
          We collect only what we need to run your bookings: your contact details, your booking, and a record of your payment. Your
          card and UPI details stay with our payment partner, and we never sell your data.
        </p>
      }
      sections={SECTIONS}
      related={{ to: '/terms', label: 'Terms of Service' }}
    />
  );
}
