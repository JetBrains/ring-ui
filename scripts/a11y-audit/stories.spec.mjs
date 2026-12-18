import {test} from '@playwright/test';

import {loadStories} from './stories.mjs';

for (const [title, body] of loadStories()) {
  test(title, body);
}
