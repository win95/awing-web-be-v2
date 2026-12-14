export default {
  routes: [
    {
      method: 'POST',
      path: '/event-registrations',
      handler: 'event-registration.register',
      config: {
        auth: false,
      },
    },
  ],
};
