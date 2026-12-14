export default {
  routes: [
    {
      method: 'POST',
      path: '/newsletter/subscribe',
      handler: 'newsletter-subscription.subscribe',
      config: {
        auth: false,
      },
    },
    {
      method: 'GET',
      path: '/newsletter/confirm',
      handler: 'newsletter-subscription.confirm',
      config: {
        auth: false,
      },
    },
  ],
};
