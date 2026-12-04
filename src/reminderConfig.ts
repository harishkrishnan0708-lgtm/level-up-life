/**
 * The public half of the key that signs reminder notifications. Like the Firebase config, it is public by design: the
 * phone uses it to check that notifications really come from this game. The private half is only ever a GitHub secret.
 * Filled in by scripts/setup-reminder-keys.sh.
 */
export const VAPID_PUBLIC_KEY = 'BMx5B9X4OC6XMSPl-5aYyy27M8E-q1M24GJPhqde_a_qsSWFMv_tfNerOG3DyradwrxsVMoRQLKJL4qLrZCDlLw'
