import { expect, test } from 'vitest';
import { resolveLandingUrl, resolveVisitTarget } from './counterUrl';

test('resolveLandingUrl returns canonical origin + trailing-slash root for root and relative bases', () => {
  expect(resolveLandingUrl('https://epilepsy.org.hk', '/')).toBe('https://epilepsy.org.hk/');
  expect(resolveLandingUrl('https://epilepsy.org.hk', './')).toBe('https://epilepsy.org.hk/');
  expect(resolveLandingUrl('https://epilepsy.org.hk', '.')).toBe('https://epilepsy.org.hk/');
  expect(resolveLandingUrl('https://epilepsy.org.hk', '')).toBe('https://epilepsy.org.hk/');
  expect(resolveLandingUrl('https://epilepsy.org.hk', undefined)).toBe('https://epilepsy.org.hk/');
});

test('resolveLandingUrl preserves subfolder base path with trailing slash and non-default ports', () => {
  expect(resolveLandingUrl('https://yookoala.github.io', '/BeAwareNBeAround/')).toBe('https://yookoala.github.io/BeAwareNBeAround/');
  expect(resolveLandingUrl('https://yookoala.github.io', '/BeAwareNBeAround')).toBe('https://yookoala.github.io/BeAwareNBeAround/');
  expect(resolveLandingUrl('https://yookoala.github.io', 'BeAwareNBeAround/')).toBe('https://yookoala.github.io/BeAwareNBeAround/');
  expect(resolveLandingUrl('http://127.0.0.1:4174', '/')).toBe('http://127.0.0.1:4174/');
  expect(resolveLandingUrl('http://127.0.0.1:4174', '/app/')).toBe('http://127.0.0.1:4174/app/');
});

test('resolveLandingUrl returns empty string for missing or opaque origins', () => {
  expect(resolveLandingUrl('', '/')).toBe('');
  expect(resolveLandingUrl('null', '/')).toBe('');
});

test('resolveVisitTarget normalizes known routes and strips trailing slashes', () => {
  expect(resolveVisitTarget('/')).toBe('/');
  expect(resolveVisitTarget('')).toBe('/');
  expect(resolveVisitTarget(undefined)).toBe('/');
  expect(resolveVisitTarget('/resource')).toBe('/resource');
  expect(resolveVisitTarget('/resource/')).toBe('/resource');
  expect(resolveVisitTarget('/resource/social')).toBe('/resource/social');
  expect(resolveVisitTarget('/resource/courses/')).toBe('/resource/courses');
  expect(resolveVisitTarget('/resource/privacy')).toBe('/resource/privacy');
  expect(resolveVisitTarget('/resource/terms')).toBe('/resource/terms');
  expect(resolveVisitTarget('/guide/setup')).toBe('/guide/setup');
  expect(resolveVisitTarget('/guide/what-is/')).toBe('/guide/what-is');
  expect(resolveVisitTarget('/guide/faq')).toBe('/guide/faq');
  expect(resolveVisitTarget('/emergency')).toBe('/emergency');
  expect(resolveVisitTarget('/emergency/')).toBe('/emergency');
});

test('resolveVisitTarget clamps unknown routes to /unknown to bound count-table cardinality', () => {
  expect(resolveVisitTarget('/wp-login.php')).toBe('/unknown');
  expect(resolveVisitTarget('/does-not-exist')).toBe('/unknown');
  expect(resolveVisitTarget('/resource/not-a-route')).toBe('/unknown');
});
