let razorpayLoadPromise = null;

export function loadRazorpayCheckout() {
  if (typeof window !== "undefined" && window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }

  if (razorpayLoadPromise) {
    return razorpayLoadPromise;
  }

  razorpayLoadPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existingScript) {
      if (window.Razorpay) {
        resolve(window.Razorpay);
        return;
      }
      existingScript.addEventListener("load", () => {
        if (window.Razorpay) resolve(window.Razorpay);
        else {
          razorpayLoadPromise = null;
          reject(new Error("Razorpay Checkout failed to initialize."));
        }
      }, { once: true });
      existingScript.addEventListener("error", () => {
        razorpayLoadPromise = null;
        reject(new Error("Unable to load Razorpay Checkout. Check your internet connection."));
      }, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve(window.Razorpay);
      } else {
        razorpayLoadPromise = null;
        reject(new Error("Razorpay Checkout failed to initialize."));
      }
    };
    script.onerror = () => {
      script.remove();
      razorpayLoadPromise = null;
      reject(new Error("Unable to load Razorpay Checkout. Check your internet connection."));
    };
    document.body.appendChild(script);
  });

  return razorpayLoadPromise;
}
