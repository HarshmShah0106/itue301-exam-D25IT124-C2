const appointmentEvents = require("../events/appointmentEvents");

const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

// Asynchronous simulated SMS reminder listener (non-blocking)
appointmentEvents.on("appointment-booked", async (appointment) => {
  try {
    console.log(
      `[${new Date().toISOString()}] [REMINDER] start ${appointment.appointmentNo}`
    );

    await delay(2000);

    console.log(
      `[${new Date().toISOString()}] [REMINDER] done ${appointment.appointmentNo}`
    );
  } catch (error) {
    console.error(
      `[${new Date().toISOString()}] [REMINDER] error:`,
      error.message
    );
  }
});
