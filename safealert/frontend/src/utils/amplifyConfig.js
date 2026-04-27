// src/utils/amplifyConfig.js
import { Amplify } from 'aws-amplify';

export const configureAmplify = () => {
  Amplify.configure({
    Auth: {
      Cognito: {
        region: process.env.REACT_APP_COGNITO_REGION,
        userPoolId: process.env.REACT_APP_COGNITO_USER_POOL_ID,
        userPoolClientId: process.env.REACT_APP_COGNITO_APP_CLIENT_ID,
        signInWithRedirect: false,
        loginWith: { email: true },
      },
    },
  });
};
