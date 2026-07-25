import { clerkClient } from "@clerk/express";

export const protectAdmin = async (req, res, next)=>{
  try {
    const { userId } = req.auth();

    if (!userId) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const user = await clerkClient.users.getUser(userId)
    const adminEmails = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
    const userEmails = (user.emailAddresses || [])
      .map((email) => email.emailAddress?.toLowerCase())
      .filter(Boolean);
    const isAdmin =
      user.privateMetadata.role === "admin" ||
      user.publicMetadata.role === "admin" ||
      userEmails.some((email) => adminEmails.includes(email));

    if(!isAdmin){
      return res.status(403).json({
        success: false,
        message: userEmails.length
          ? `not authorized. Add ${userEmails[0]} to ADMIN_EMAILS or set Clerk role to admin.`
          : "not authorized",
      })
    }

    next();
  } catch (error) {
    console.error(error);
    return res.status(401).json({success: false, message: "not authorized"});
  }
}
