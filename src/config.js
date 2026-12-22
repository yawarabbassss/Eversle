// Everything you need to fill in before launch.
export const SITE = {
  // Where the contact form is sent (a Formspree, Getform, Make or n8n webhook URL, or your own API).
  // It receives a JSON POST. While this is empty the form tells visitors it is not connected.
  formEndpoint: '',

  // Shown beside the form once filled in. Leave empty to hide.
  email: '',
  phone: '',

  // Times offered under "Book a call", and how many working days ahead to show.
  callTimes: ['10:00', '11:30', '14:00', '15:30', '17:00'],
  callDays: 5,
}

export const WORK = [
  ['nightjar', 'Nightjar Coffee', 'Cafe'],
  ['fernhollow', 'Fernhollow', 'Florist'],
  ['voltway', 'Voltway', 'Electrician'],
  ['lowtide', 'Low Tide Cabins', 'Holiday stays'],
  ['ironhouse', 'Ironhouse', 'Gym'],
  ['spine', 'Spine & Thread', 'Bookbinder'],
  ['emberloaf', 'Ember Loaf', 'Bakery'],
  ['anvil', 'Anvil & Oak', 'Metalwork'],
  ['pixelpier', 'Pixel Pier', 'Arcade'],
  ['northroad', 'Northroad', 'Road trips'],
  ['cassette', 'Cassette Cycles', 'Bike repair'],
  ['clearline', 'Clearline Dental', 'Dentist'],
]
