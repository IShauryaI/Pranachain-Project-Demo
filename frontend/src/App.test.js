import config from './config';

test('the website knows where the server is', () => {
  expect(config.API_BASE_URL).toMatch(/\/api$/);
  expect(config.MEDIA_URL).toMatch(/\/media$/);
});
