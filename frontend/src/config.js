/**
 * Application configuration
 */

const config = {
  API_BASE_URL: process.env.REACT_APP_API_URL || 'http://localhost:8000/api',
  MEDIA_URL: process.env.REACT_APP_MEDIA_URL || 'http://localhost:8000/media',
  TOKEN_KEY: 'access_token',
  REFRESH_TOKEN_KEY: 'refresh_token',
  USER_KEY: 'user_data'
};

export default config;