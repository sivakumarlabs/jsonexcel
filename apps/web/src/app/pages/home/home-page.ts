import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Icon } from '../../shared/icon';

/**
 * "/" — the JSON to Excel converter (mockups 01–05, 13–14).
 * The hero copy is final; the converter card is built next.
 */
@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  templateUrl: './home-page.html',
  styleUrl: './home-page.css',
})
export class HomePage {}
