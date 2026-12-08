const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "MediSlot Clinic Appointment Booking API",
    version: "1.0.0",
    description:
      "REST API for MediSlot (ITUE301 Set B + Production Enhancements). Never include real tokens or keys in documentation.",
  },
  servers: [{ url: "http://localhost:5000/api/v1" }],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  paths: {
    "/health": {
      get: { summary: "Service health check", responses: { 200: { description: "OK" } } },
    },
    "/auth/register": {
      post: { summary: "Register patient account", responses: { 201: { description: "Created" }, 409: { description: "Duplicate email" } } },
    },
    "/auth/login": {
      post: { summary: "Authenticate user & issue 1h JWT", responses: { 200: { description: "Authenticated or MFA challenge" }, 401: { description: "Invalid credentials" } } },
    },
    "/auth/mfa/verify-login": {
      post: { summary: "Complete MFA login challenge", responses: { 200: { description: "Authenticated" }, 401: { description: "Invalid code" } } },
    },
    "/doctors": {
      get: { summary: "Get all doctors (cached 60s, X-Cache header)", responses: { 200: { description: "Doctor list" } } },
    },
    "/doctors/{id}/slots": {
      get: { summary: "Get live slot availability for a date", responses: { 200: { description: "Slot list" } } },
    },
    "/doctors/{id}": {
      patch: { summary: "Update doctor availability (Doctor only, invalidates cache)", security: [{ BearerAuth: [] }], responses: { 200: { description: "Updated" }, 403: { description: "Forbidden" } } },
    },
    "/appointments": {
      post: { summary: "Book appointment (Patient only)", security: [{ BearerAuth: [] }], responses: { 201: { description: "Booked" }, 409: { description: "Slot conflict" } } },
    },
    "/appointments/my": {
      get: { summary: "Get authenticated patient appointments", security: [{ BearerAuth: [] }], responses: { 200: { description: "Appointments" } } },
    },
    "/appointments/doctor": {
      get: { summary: "Get appointments assigned to authenticated doctor", security: [{ BearerAuth: [] }], responses: { 200: { description: "Doctor appointments" } } },
    },
    "/appointments/{id}/cancel": {
      patch: { summary: "Cancel own booked appointment", security: [{ BearerAuth: [] }], responses: { 200: { description: "Cancelled" }, 403: { description: "Forbidden" } } },
    },
    "/appointments/{id}/reschedule": {
      patch: { summary: "Reschedule own booked appointment", security: [{ BearerAuth: [] }], responses: { 200: { description: "Rescheduled" }, 409: { description: "Slot conflict" } } },
    },
    "/appointments/{id}/status": {
      patch: { summary: "Advance appointment status (Doctor only)", security: [{ BearerAuth: [] }], responses: { 200: { description: "Updated" }, 400: { description: "Invalid transition" } } },
    },
    "/appointments/{id}/waiting-room": {
      get: { summary: "Get virtual waiting room queue position", security: [{ BearerAuth: [] }], responses: { 200: { description: "Queue info" } } },
    },
    "/appointments/{id}/pass": {
      get: { summary: "Download PDF appointment pass with QR token", security: [{ BearerAuth: [] }], responses: { 200: { description: "PDF file" } } },
    },
    "/appointments/verify-qr": {
      post: { summary: "Verify QR pass and check in patient (Doctor only)", security: [{ BearerAuth: [] }], responses: { 200: { description: "Checked in" } } },
    },
    "/notifications": {
      get: { summary: "Get user notifications", security: [{ BearerAuth: [] }], responses: { 200: { description: "Notifications" } } },
    },
    "/security/sessions": {
      get: { summary: "List active user sessions", security: [{ BearerAuth: [] }], responses: { 200: { description: "Sessions" } } },
    },
    "/admin/analytics": {
      get: { summary: "Admin analytics aggregation (Admin only)", security: [{ BearerAuth: [] }], responses: { 200: { description: "Analytics" } } },
    },
    "/ai/assistant": {
      post: { summary: "MediSlot Gemini scheduling assistant", security: [{ BearerAuth: [] }], responses: { 200: { description: "Assistant reply" } } },
    },
  },
};

module.exports = swaggerSpec;
