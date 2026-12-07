// UI feature flags — toggle features that exist in code but are not in use yet.

/**
 * License plate capture and display.
 * Disabled: the input is hidden at check-in and the plate is not shown anywhere
 * (ticket details, saved vehicles, car diagram, receipts).
 * Set to `true` to bring every license plate field back.
 */
export const SHOW_LICENSE_PLATE = false;
