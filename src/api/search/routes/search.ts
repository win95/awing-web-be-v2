export default {
  routes: [
    {
      method: 'GET',
      path: '/search/config',
      handler: 'search.getConfig',
      config: {
        auth: false,
      },
    },
    {
      method: 'GET',
      path: '/search',
      handler: 'search.query',
      config: {
        auth: false,
      },
    },
  ],
};
