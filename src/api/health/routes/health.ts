export default {
  routes: [
    {
      method: 'GET',
      path: '/health',
      handler: 'health.check',
      config: {
        auth: false,
      },
    },
    {
      method: 'GET',
      path: '/up',
      handler: 'health.check',
      config: {
        auth: false,
      },
    },
  ],
};
