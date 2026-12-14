export default {
  routes: [
    {
      method: 'POST',
      path: '/leads',
      handler: 'lead.submitLead',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/leads/send-otp',
      handler: 'lead.sendOtp',
      config: {
        auth: false,
      },
    },
    {
      method: 'POST',
      path: '/leads/verify-otp',
      handler: 'lead.verifyOtp',
      config: {
        auth: false,
      },
    },
    {
      method: 'GET',
      path: '/leads/verify-magic-link',
      handler: 'lead.verifyMagicLink',
      config: {
        auth: false,
      },
    },
  ],
};
