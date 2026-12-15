import { AdminData } from './types';

// Starting data, copied from what the website currently shows.
export const INITIAL_DATA: AdminData = {
  admin: {
    id: 'admin-1',
    name: 'Super Admin',
    email: 'admin@gmanddudeholidays.com',
    role: 'SUPER_ADMIN',
    password: 'admin123',
  },

  buses: [],

  busTypes: [
    {
      id: 'bt-sleeper',
      name: 'AC Sleeper',
      tagline: 'Rest easy on overnight journeys',
      capacity: '30–36 berths',
      pricePerKm: 65,
      features: ['Full-length berths', 'Blankets & pillows', 'Reading lights', 'Charging points'],
      popular: false,
    },
    {
      id: 'bt-seater',
      name: 'AC Seater',
      tagline: 'Comfortable push-back seating',
      capacity: '40–45 seats',
      pricePerKm: 55,
      features: ['Push-back seats', 'Ample legroom', 'LED TV & music', 'Charging points'],
      popular: false,
    },
    {
      id: 'bt-luxury',
      name: 'Luxury Coach',
      tagline: 'Premium travel, first-class comfort',
      capacity: '45–49 seats',
      pricePerKm: 85,
      features: ['Recliner seats', 'Wi-Fi on board', 'Washroom', 'GPS live tracking'],
      popular: true,
    },
    {
      id: 'bt-mini',
      name: 'Mini Bus',
      tagline: 'Perfect for family & small groups',
      capacity: '20–28 seats',
      pricePerKm: 40,
      features: ['Comfortable seating', 'Luggage space', 'Music system', 'Easy hill-route access'],
      popular: false,
    },
  ],

  bookings: [],




  faqs: [
    {
      id: 'FAQ-1',
      question: 'How can I book a bus ticket?',
      answer:
        'You can book your bus easily through our website. Simply enter your travel details in the booking form, choose your preferred bus type, and confirm your booking with a small advance payment.',
    },
    {
      id: 'FAQ-2',
      question: 'What payment methods are accepted?',
      answer:
        'We accept UPI, debit and credit cards, net banking, bank transfer and cash. A small advance confirms your booking and the balance is paid at the end of the trip.',
    },
    {
      id: 'FAQ-3',
      question: 'Can I cancel or reschedule my booking?',
      answer:
        'Yes. You can reschedule your travel date or change your route subject to availability. Contact our support team as early as possible so we can arrange it for you.',
    },
    {
      id: 'FAQ-4',
      question: 'Will I get a refund if I cancel my ticket?',
      answer:
        'Cancellations made well before the travel date get the advance refunded, minus a small cancellation fee. Refunds are processed to your original payment method within 5–7 working days.',
    },
    {
      id: 'FAQ-5',
      question: 'What amenities are available on the buses?',
      answer:
        'Depending on the bus type, you get AC, push-back or recliner seats, charging points, LED TV and music, reading lights, blankets and pillows, Wi-Fi and GPS live tracking.',
    },
  ],


  settings: {
    businessName: 'GM & Dude Holidays',
    phone: '+91 98765 43210',
    whatsapp: '+91 98765 43210',
    email: 'info@gmanddudeholidays.com',
    address: 'Dharmapuri, Tamil Nadu',
    mapQuery: 'Dharmapuri, Tamil Nadu',
    footerAbout:
      'Comfortable tourist buses for family trips, pilgrimages, weddings and group tours, with experienced drivers and easy booking.',
    socials: { facebook: '', instagram: '', youtube: '' },
    homeHero: {
      eyebrow: 'Your journey starts here',
      title: 'Explore More.',
      highlight: 'Travel Better.',
      description: 'Book comfortable and safe tourist buses for your next adventure.',
    },
    contactHero: {
      eyebrow: "We're here to help",
      title: 'Get in Touch.',
      highlight: 'Contact Us.',
      description: "Call, chat or send us your trip details and we'll help you plan your next journey.",
    },
    cities: [
      'Bangalore', 'Chennai', 'Coimbatore', 'Dharmapuri', 'Hosur', 'Kodaikanal', 'Madurai', 'Munnar',
      'Mysore', 'Ooty', 'Pondicherry', 'Rameswaram', 'Salem', 'Trichy',
    ],
    tripTypes: ['Bus Booking', 'Tour Package', 'Group Booking', 'Wedding / Event', 'Other'],
    bookingDays: 14,
    advancePercent: 20,
    seo: {
      title: 'GM & Dude Holidays — Tourist Bus Booking',
      description: 'Book comfortable AC sleeper, AC seater, luxury coach and mini bus hire for tours, pilgrimages and weddings.',
    },
  },
};
