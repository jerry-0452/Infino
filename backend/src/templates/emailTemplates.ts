export const baseTemplate = (content: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: 'Inter', system-ui, -apple-system, sans-serif; background-color: #fcfcfc; margin: 0; padding: 0; -webkit-font-smoothing: antialiased; }
    .email-container { max-width: 560px; margin: 60px auto; background: #ffffff; border: 1px solid #e1e4e8; border-radius: 12px; overflow: hidden; }
    .header { padding: 40px 48px; border-bottom: 1px solid #f1f1f1; }
    .logo-text { font-size: 20px; font-weight: 900; color: #000; letter-spacing: -1px; }
    .content { padding: 48px; }
    .content h2 { font-size: 26px; font-weight: 700; color: #111; margin-bottom: 24px; letter-spacing: -0.5px; }
    .content p { font-size: 16px; line-height: 1.6; color: #444; margin-bottom: 30px; }
    .cta-button { display: inline-block; background: #004dff; color: #ffffff !important; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 15px; box-shadow: 0 4px 12px rgba(0,77,255,0.2); }
    .footer { padding: 32px 48px; background: #fafafa; border-top: 1px solid #f1f1f1; }
    .footer-text { font-size: 12px; color: #888; line-height: 1.6; }
    .security-badge { display: inline-block; padding: 4px 8px; background: #f0f4ff; color: #004dff; font-size: 10px; font-weight: 800; border-radius: 4px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px; }
  </style>
</head>
<body>
  <div class="email-container">
    <div class="header" style="text-align: center;">
      <img src="https://getinfino.online/logo.png" alt="Infino" style="width: 48px; height: 48px; margin-bottom: 8px;">
      <div class="logo-text">INFINO.</div>
    </div>
    <div class="content">
      <div class="security-badge">Identity Authorization</div>
      ${content}
    </div>
    <div class="footer">
      <div class="footer-text">
        <strong>Infino Enterprise Node</strong><br/>
        Autonomous Project Lifecycle Framework<br/>
        This matches your registered workspace security protocols.
      </div>
    </div>
  </div>
</body>
</html>
`;

export const verificationTemplate = (link: string) => baseTemplate(`
  <h2>Activate Workspace Access</h2>
  <p>Your professional node has been provisioned. To finalize the security handshake and activate your workspace, please use the activation link below. This ensures your account is secure and ready for production.</p>
  <a href="${link}" class="cta-button">Confirm Professional Identity</a>
  <p style="margin-top: 30px; font-size: 13px; color: #999;">If you did not initiate this node creation, please ignore this transmission. Link expires in 24 hours.</p>
`);

export const inviteTemplate = (link: string, senderName: string) => baseTemplate(`
  <h2>Collaboration Authorized</h2>
  <p><strong>${senderName}</strong> has authorized your team access to an Infino workflow. Join the environment to begin synchronizing tasks and execution data.</p>
  <a href="${link}" class="cta-button">Join Workflow</a>
  <p style="margin-top: 30px; font-size: 13px; color: #999;">Authorization link expires in 48 hours.</p>
`);

export const resetPasswordTemplate = (link: string) => baseTemplate(`
  <h2>Password Restoration</h2>
  <p>We received an authentication request to restore access to your Infino account. To establish a new secure entry key, please use the link below.</p>
  <a href="${link}" class="cta-button" style="background: #111; box-shadow: 0 4px 12px rgba(0,0,0,0.2);">Reset Access Key</a>
  <p style="margin-top: 30px; font-size: 13px; color: #999;">This link is valid for 60 minutes for security reasons.</p>
`);
