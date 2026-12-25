import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { catchError, map, of, throwError } from 'rxjs';

export interface AccessStatus {
	enabled: boolean;
	testMode: boolean;
	freeLessons: number;
	priceCents: number;
	accessMonths: number;
	currency: string;
	fullAccess: boolean;
	expiresAt: string | null;
}

type Response<T> = { code: number; data: T };

@Injectable({ providedIn: 'root' })
export class AccessService {
	private readonly http = inject(HttpClient);
	private readonly url = environment.root_url + '/access';

	getStatus() {
		return this.http.get<Response<AccessStatus>>(this.url).pipe(
			map(res => res.data),
			// Old API deployments don't have this route yet. Preserve their current
			// behavior only on 404; network or authorization errors are not access.
			catchError(err =>
				err.status === 404
					? of<AccessStatus>({
							enabled: false,
							testMode: false,
							freeLessons: 0,
							priceCents: 0,
							accessMonths: 0,
							currency: 'eur',
							fullAccess: true,
							expiresAt: null,
						})
					: throwError(() => err)
			)
		);
	}

	checkout() {
		return this.http
			.post<Response<{ url: string }>>(this.url + '/checkout', {})
			.pipe(
				map(res => {
					const url = new URL(res.data.url);
					if (
						url.protocol !== 'https:' ||
						url.hostname !== 'checkout.stripe.com'
					) {
						throw new Error('Lien de paiement invalide');
					}
					return url.toString();
				})
			);
	}
}
