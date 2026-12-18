import ErrorScreen, { actionClass } from '@/components/ErrorScreen';
import HomeLink from '@/components/HomeLink';

// Next adds noindex to not-found responses itself.
export const metadata = {
  title: 'Not found',
  description: 'Nothing lives at this address.',
};

export default function NotFound() {
  return (
    <ErrorScreen title="Off the map." message="Nothing lives at this address.">
      <HomeLink className={actionClass}>
        Back to the start
      </HomeLink>
    </ErrorScreen>
  );
}
