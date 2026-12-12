import React from "react";
import PageHeader from "../CommenComponents/PageHeader";

const TermsAndConditions = () => {
  return (
    <>
      <PageHeader title="Terms & Conditions" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-gray-700 leading-relaxed space-y-8">

        <section>
          <h1 className="text-3xl font-bold text-primary-dark mb-4">
            Terms & Conditions
          </h1>

          <p>
            Welcome to Car & Taxi Booking. By accessing or using this website,
            you agree to these Terms & Conditions. They apply to all visitors,
            customers, and users of our ride and rental services.
          </p>

          <p className="mt-3">
            If you do not agree with these terms, please refrain from using the
            website. We reserve the right to update or modify these terms at any
            time without prior notice.
          </p>
        </section>

        {/* Website Usage */}
        <section>
          <h2 className="text-xl font-semibold mb-2">1. Website Usage</h2>
          <p>
            Users agree to access this website only for lawful purposes and not
            to engage in activities that may harm, disrupt, or compromise the
            functionality or security of the website.
          </p>

          <p className="mt-2">
            Any attempt to gain unauthorized access to the website, servers, or
            databases associated with the platform is strictly prohibited.
          </p>
        </section>

        {/* User Accounts */}
        <section>
          <h2 className="text-xl font-semibold mb-2">2. User Accounts</h2>

          <p>
            Customers may create an account to request rides or car rentals and
            review their bookings. Users are responsible for maintaining the
            confidentiality of their account credentials.
          </p>

          <p className="mt-2">
            Any activity performed under your account will be considered your
            responsibility.
          </p>
        </section>

        {/* Vehicle and service information */}
        <section>
          <h2 className="text-xl font-semibold mb-2">3. Vehicle and Service Information</h2>

          <p>
            Vehicle details, service descriptions, images, and prices are
            provided to help you choose a ride or rental. Confirm the vehicle,
            pickup details, and applicable charges before starting your trip.
          </p>

          <p className="mt-2">
            Vehicle availability and service details may change. The specific
            terms shown for a ride or rental at booking time will apply.
          </p>
        </section>

        {/* Vehicle details */}
        <section>
          <h2 className="text-xl font-semibold mb-2">4. Vehicle Details</h2>

          <p>
            Vehicle images are illustrative. The exact vehicle provided may
            vary by model, color, and features; review the confirmed booking
            details before your journey.
          </p>
        </section>

        {/* Pricing */}
        <section>
          <h2 className="text-xl font-semibold mb-2">5. Pricing & Payments</h2>

          <p>
            All prices listed on the website are in Indian Rupees (₹) unless
            otherwise stated. Prices are subject to change without prior notice.
          </p>

          <p className="mt-2">
            Any payment requirements and available payment methods will be
            shown during the booking process. A request is subject to
            confirmation by the service provider.
          </p>
        </section>

        {/* Vehicle availability */}
        <section>
          <h2 className="text-xl font-semibold mb-2">6. Vehicle Availability</h2>

          <p>
            Ride and rental availability can change based on location, timing,
            and provider capacity. If a requested service is unavailable, the
            customer will be informed about the next steps.
          </p>
        </section>

        {/* Booking confirmation */}
        <section>
          <h2 className="text-xl font-semibold mb-2">7. Booking Confirmation</h2>

          <p>
            A booking is confirmed only when confirmation is provided through
            the service. A submitted request alone does not guarantee that a
            ride or rental has been accepted.
          </p>

          <p className="mt-2">
            Bookings may be declined or cancelled if a vehicle is unavailable,
            payment cannot be verified, or suspicious activity is detected.
          </p>
        </section>

        {/* Booking changes and cancellations */}
        <section>
          <h2 className="text-xl font-semibold mb-2">8. Booking Changes and Cancellations</h2>

          <p>
            Changes and cancellations are subject to the conditions shown for
            the selected ride or rental. Please review those conditions before
            confirming a booking.
          </p>
        </section>

        {/* Pickup and ride timing */}
        <section>
          <h2 className="text-xl font-semibold mb-2">9. Pickup and Ride Timing</h2>

          <p>
            Pickup locations and times are provided with the booking details.
            Customers should arrive at the agreed pickup point on time.
          </p>

          <ul className="list-disc pl-6 mt-2 space-y-1">
            <li>Check your confirmed pickup location and time before travelling</li>
            <li>Contact the service provider if your plans or pickup details change</li>
            <li>Allow for traffic, weather, and other travel conditions</li>
          </ul>

          <p className="mt-2">
            Journey times may vary due to traffic, weather, road conditions, and
            other circumstances outside the service provider's control.
          </p>
        </section>

        {/* Cancellations and refunds */}
        <section>
          <h2 className="text-xl font-semibold mb-2">10. Cancellations and Refunds</h2>

          <p>
            Refund eligibility and timing depend on the cancellation terms for
            the selected ride or rental and the payment method used. Please
            review the booking terms or contact support for help.
          </p>

          <ul className="list-disc pl-6 mt-2 space-y-1">
            <li>Keep your booking reference available when requesting assistance</li>
            <li>Report billing or service issues to the booking support team</li>
          </ul>
        </section>

        {/* Privacy */}
        <section>
          <h2 className="text-xl font-semibold mb-2">11. Privacy Policy</h2>

          <p>
            We respect your privacy and are committed to protecting your
            personal information. Customer data is used to manage bookings,
            provide requested services, and improve user experience.
          </p>

          <ul className="list-disc pl-6 mt-2 space-y-1">
            <li>Customer details such as name, phone number, and address are collected.</li>
            <li>Information is used to coordinate bookings and provide services.</li>
            <li>We do not sell or share personal data with third parties.</li>
          </ul>
        </section>

        {/* Fraud */}
        <section>
          <h2 className="text-xl font-semibold mb-2">12. Fraud Prevention</h2>

          <p>
            We reserve the right to cancel bookings if fraudulent activity,
            unauthorized payment methods, or suspicious transactions are
            detected.
          </p>
        </section>

        {/* Intellectual Property */}
        <section>
          <h2 className="text-xl font-semibold mb-2">13. Intellectual Property</h2>

          <p>
            All website content including images, designs, logos, graphics, and
            text are the property of our brand and protected by copyright laws.
          </p>
        </section>

        {/* Force Majeure */}
        <section>
          <h2 className="text-xl font-semibold mb-2">14. Force Majeure</h2>

          <p>
            We shall not be liable for delays or failure to perform obligations
            due to events beyond our control such as natural disasters,
            pandemics, transportation disruptions, or government restrictions.
          </p>
        </section>

        {/* Governing Law */}
        <section>
          <h2 className="text-xl font-semibold mb-2">15. Governing Law</h2>

          <p>
            These Terms & Conditions are governed by the laws of India. Any
            disputes shall be subject to the jurisdiction of courts in Tamil
            Nadu.
          </p>
        </section>

      </div>
    </>
  );
};

export default TermsAndConditions;