const ALLOWED_SLOTS = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
];

const ALLOWED_VISIT_TYPES = ["in-person", "video"];

const ALLOWED_STATUSES = [
  "booked",
  "checked-in",
  "in-consultation",
  "completed",
  "cancelled",
];

const NEXT_STATUS = {
  booked: "checked-in",
  "checked-in": "in-consultation",
  "in-consultation": "completed",
};

module.exports = {
  ALLOWED_SLOTS,
  ALLOWED_VISIT_TYPES,
  ALLOWED_STATUSES,
  NEXT_STATUS,
};
