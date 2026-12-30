/* The row of colors under the drawing in Simple mode (shared/kid-colors.ts), for the vector app. */
import { state, on, emit } from '../core/env.ts';
import { setFill } from '../core/palette.ts';
import { initKidColors } from '../shared/kid-colors.ts';
import { t } from '../shared/i18n.ts';

initKidColors({ state, on, setFill, shiftClick: (c) => emit('swatch-shift', c), none: t('No color – the bucket erases with it') });
