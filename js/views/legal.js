// Privacy Policy, Terms of Use and health disclaimer.
// NOTE FOR THE APP OWNER: this is a plain-language starting point, not legal advice.
// Fill in ownerName / contactEmail / jurisdiction in js/config.js and have a lawyer review before launching publicly.
(function (R) {
  const C = R.CONFIG || {};
  const UPDATED = 'December 14, 2026';
  const app = () => R.esc(C.appName || 'Recomp');
  const owner = () => R.esc(C.ownerName || 'the operator of this app');
  const contact = () => C.contactEmail ? `<a class="accent" href="mailto:${R.esc(C.contactEmail)}">${R.esc(C.contactEmail)}</a>` : 'the contact details provided by the operator of this app';
  const place = () => R.esc(C.jurisdiction || 'the place where the operator of this app is based');

  R.legalHtml = function () {
    const online = !!(R.cloud && R.cloud.enabled);
    return `
    <div class="card legal">
      <h2>Privacy Policy</h2>
      <p class="tiny muted">Last updated: ${UPDATED}</p>
      <p>This policy explains what ${app()} (“the app”, “we”), run by ${owner()}, collects, why, and how it is protected. We collect as little as we can and <b>we never sell your data</b>.</p>

      <h3>1. What we collect</h3>
      <ul>
        <li><b>Account details:</b> your name or nickname and your email address${online ? ', or the basic profile your Google or Apple account shares when you sign in with them' : ''}.</li>
        <li><b>Health and fitness information you enter:</b> age, sex, height, weight, body measurements, goals, food logs, water, steps, sleep, mood, supplements and workouts.</li>
        <li><b>Photos you choose to add:</b> progress photos, daily check-in photos and food/label photos you scan.</li>
        <li><b>Coach chats:</b> messages you send to the AI coach and its replies.</li>
      </ul>
      <p>We do not collect your location or contacts, and we do not use advertising trackers.</p>

      <h3>2. How we use it</h3>
      <ul>
        <li>To run the app: calculate your targets, show your progress, build your workout plan and coach you.</li>
        <li>To keep your data safe: syncing between your devices and keeping daily backups${online ? ' (the last 30 days)' : ''} so you can recover it.</li>
        <li>For the leaderboard, <b>only if you switch it on</b>: other users then see your nickname and weekly points. Nothing else is shown to anyone.</li>
      </ul>

      <h3>3. Who processes your data</h3>
      <ul>
        ${online ? '<li><b>Supabase</b> stores accounts, app data, backups and photos on secure servers.</li>' : '<li>Your data is stored in this browser on your device.</li>'}
        <li><b>Google (Gemini AI)</b> receives food or label photos you scan, and coach messages with a summary of your numbers (no name or email), only to produce the answer.</li>
        <li><b>Open Food Facts</b> receives only the barcode number you scan.</li>
        <li><b>Netlify</b> hosts the app's web pages.</li>
        ${online ? '<li><b>Google / Apple</b> if you choose to sign in with them.</li>' : ''}
      </ul>
      <p>Each of these services has its own privacy policy. We share only what is needed for the feature you use.</p>

      <h3>4. How we protect it</h3>
      <ul>
        <li>Data is sent over encrypted connections (HTTPS).</li>
        <li>${online ? 'Database rules make sure each person can only read and change <b>their own</b> data and photos. Photos are kept in private storage.' : 'Each account on a device only sees its own data. Passwords are never stored, only a protected (hashed) version.'}</li>
        <li>Secret keys are kept on the server, never in the app.</li>
      </ul>
      <p>No system is 100% secure, but we take reasonable steps to protect your information and will tell affected users about any serious breach as required by law.</p>

      <h3>5. Your choices and rights</h3>
      <ul>
        <li><b>See and download</b> your data any time: Settings → Export backup.</li>
        <li><b>Correct</b> it by editing it in the app.</li>
        <li><b>Hide</b> yourself from the leaderboard at any time.</li>
        <li><b>Delete</b> your account and all your data and photos: Settings → Delete account. Backups are deleted with it.</li>
        <li>Questions or requests: contact ${contact()}.</li>
      </ul>

      <h3>6. Keeping data</h3>
      <p>We keep your data while your account exists. Daily backups are kept for 30 days. When you delete your account, your data and photos are deleted.</p>

      <h3>7. Children</h3>
      <p>The app is not for children under 13 (or under 16 where local law requires). We do not knowingly collect their data. If you believe a child has signed up, contact us and we will delete the account.</p>

      <h3>8. Changes</h3>
      <p>If we change this policy we will update the date above and, for big changes, tell you in the app.</p>
    </div>

    <div class="card legal">
      <h2>Terms of Use</h2>
      <p class="tiny muted">Last updated: ${UPDATED}</p>
      <p>By creating an account or using ${app()}, you agree to these terms. If you don't agree, please don't use the app.</p>

      <h3>1. Not medical advice</h3>
      <p><b>The app, its calculations, workout plans, food estimates and coaches (including AI) give general fitness and nutrition information only. They are not medical, dietary or professional advice, diagnosis or treatment.</b> Talk to a doctor before starting a new diet or exercise program, especially if you are pregnant, have a medical condition, an injury, or a history of eating disorders. Stop exercising and seek help if you feel pain, dizziness or shortness of breath. Never ignore professional medical advice because of something in the app.</p>

      <h3>2. Estimates can be wrong</h3>
      <p>Calories, nutrients, BMI, photo and barcode scans, and AI answers are estimates and may be inaccurate or incomplete. Always check food labels yourself, especially for allergies and foods you avoid (such as pork). You use this information at your own risk.</p>

      <h3>3. Your account</h3>
      <ul>
        <li>You must be at least 13 years old (or older where local law requires).</li>
        <li>Keep your password private. You are responsible for activity on your account.</li>
        <li>Give accurate information and use only your own photos.</li>
      </ul>

      <h3>4. Fair use</h3>
      <p>Don't misuse the app: no hacking, no breaking security, no uploading illegal, offensive or other people's private images, no fake or offensive nicknames, and no cheating on the leaderboard. We may remove content or suspend accounts that break these rules.</p>

      <h3>5. Your content</h3>
      <p>You own your data and photos. You give us permission to store and process them only to provide the app to you (for example, saving, syncing, backing up and analyzing them when you ask).</p>

      <h3>6. Our content</h3>
      <p>The app's design, text and code belong to ${owner()}. Exercise pictures and instructions come from the open-source free-exercise-db project; food data comes from public sources including Open Food Facts.</p>

      <h3>7. No guarantees</h3>
      <p>The app is provided “as is” and “as available”, without warranties of any kind. We don't promise it will always be available, error-free, or that you will reach any particular result.</p>

      <h3>8. Limitation of liability</h3>
      <p>To the fullest extent allowed by law, ${owner()} is not liable for any injury, illness, loss of data, or indirect or consequential damages arising from your use of the app or reliance on its information. Where liability can't be excluded, it is limited to the amount you paid to use the app in the past 12 months (if any). Nothing here limits rights you have that cannot be waived under your local consumer law.</p>

      <h3>9. Ending your use</h3>
      <p>You can stop using the app and delete your account at any time. We may suspend accounts that break these terms.</p>

      <h3>10. Law</h3>
      <p>These terms are governed by the laws of ${place()}, except where your local consumer law says otherwise.</p>

      <h3>11. Contact</h3>
      <p>Questions about these terms or your data: ${contact()}.</p>
    </div>`;
  };

  R.views.legal = () => R.legalHtml();
  R.actions.openLegal = () => R.openSheet({ type: 'legal' });
  R.sheets.legal = () => R.sheetHead('Privacy & Terms') + R.legalHtml();
})(window.R = window.R || {});
