let loaderPromise = null;

export const loadGoogleMaps = (apiKey) => {
  if (!apiKey) {
    return Promise.reject(new Error('Google Maps API key not configured.'));
  }

  if (window.google?.maps?.Map) {
    return Promise.resolve(window.google.maps);
  }

  if (loaderPromise) {
    return loaderPromise;
  }

  loaderPromise = new Promise((resolve, reject) => {
    let settled = false;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      loaderPromise = null;
      reject(err);
    };

    // Google triggers this global callback if key/billing/referrer check fails
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      if (typeof prevAuthFailure === 'function') prevAuthFailure();
      fail(new Error('Google Maps authentication or billing check failed.'));
    };

    const existing = document.querySelector('script[data-parksmart-gmaps="true"]');
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.google?.maps?.Map && !settled) {
          settled = true;
          resolve(window.google.maps);
        } else {
          fail(new Error('Google Maps failed to initialize.'));
        }
      });
      existing.addEventListener('error', () =>
        fail(new Error('Failed to load Google Maps script.'))
      );
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.dataset.parksmartGmaps = 'true';

    script.onload = () => {
      if (window.google?.maps?.Map && !settled) {
        settled = true;
        resolve(window.google.maps);
      } else {
        fail(new Error('Google Maps loaded without Map constructor.'));
      }
    };

    script.onerror = () => {
      fail(new Error('Network error loading Google Maps JavaScript API.'));
    };

    document.head.appendChild(script);
  });

  return loaderPromise;
};
