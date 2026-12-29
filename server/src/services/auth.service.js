const mongoose = require("mongoose");

const User = require("../models/User");
const UserPreference = require("../models/UserPreference");
const Session = require("../models/Session");
const RefreshTokenHistory = require("../models/RefreshTokenHistory");

const AppError = require("../utils/AppError");

const {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
} = require("../utils/tokens");

const REFRESH_TOKEN_IDLE_EXPIRY_DAYS = 7;
const REFRESH_TOKEN_ABSOLUTE_EXPIRY_DAYS = 30;

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const IDLE_EXPIRY_MS = REFRESH_TOKEN_IDLE_EXPIRY_DAYS * DAY_IN_MS;

const INVALID_REFRESH_TOKEN_MESSAGE = "Invalid or expired refresh token.";

// Create a session and generate authentication tokens.
const createAuthSession = async ({
  user,
  userAgent,
  ipAddress,
  mongoSession = null,
}) => {
  const now = new Date();

  const refreshToken = generateRefreshToken();

  const absoluteExpiresAt = new Date(
    now.getTime() + REFRESH_TOKEN_ABSOLUTE_EXPIRY_DAYS * DAY_IN_MS,
  );

  const idleExpiresAt = new Date(now.getTime() + IDLE_EXPIRY_MS);

  const expiresAt = new Date(
    Math.min(idleExpiresAt.getTime(), absoluteExpiresAt.getTime()),
  );

  const sessionData = {
    user: user._id,
    tokenHash: hashRefreshToken(refreshToken),
    userAgent,
    ipAddress,
    expiresAt,
    absoluteExpiresAt,
  };

  const [session] = await Session.create(
    [sessionData],
    mongoSession ? { session: mongoSession } : {},
  );

  const accessToken = generateAccessToken({
    userId: user._id,
    sessionId: session._id,
  });

  return {
    accessToken,
    refreshToken,
  };
};

// Return safe user information.
const serializeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
});

// Register a new user and create their initial session.
const register = async ({ name, email, password, userAgent, ipAddress }) => {
  const mongoSession = await mongoose.startSession();

  try {
    let result;

    await mongoSession.withTransaction(
      async () => {
        const user = new User({
          name,
          email,
        });

        user.password = password;

        await user.save({
          session: mongoSession,
        });

        await UserPreference.create([{ user: user._id }], {
          session: mongoSession,
        });

        const tokens = await createAuthSession({
          user,
          userAgent,
          ipAddress,
          mongoSession,
        });

        result = {
          user: serializeUser(user),
          ...tokens,
        };
      },
      {
        readConcern: {
          level: "snapshot",
        },
        writeConcern: {
          w: "majority",
        },
        readPreference: "primary",
      },
    );

    return result;
  } finally {
    await mongoSession.endSession();
  }
};

// Authenticate an existing user.
const login = async ({ email, password, userAgent, ipAddress }) => {
  const user = await User.findOne({
    email,
  }).select("+passwordHash");

  if (!user || !user.isActive || !(await user.comparePassword(password))) {
    throw new AppError("Invalid email or password.", 401);
  }

  const tokens = await createAuthSession({
    user,
    userAgent,
    ipAddress,
  });

  return {
    user: serializeUser(user),
    ...tokens,
  };
};

// Revoke the current authentication session.
const logout = async ({ sessionId, userId }) => {
  const session = await Session.findOneAndUpdate(
    {
      _id: sessionId,
      user: userId,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
    {
      new: true,
    },
  );

  if (!session) {
    throw new AppError("Your session is already invalid or has expired.", 401);
  }

  return {
    success: true,
  };
};

// Rotate a refresh token and detect previously consumed tokens.
const refresh = async (refreshToken) => {
  // Reject malformed tokens before database operations.
  if (
    typeof refreshToken !== "string" ||
    !/^[A-Za-z0-9_-]{43}$/.test(refreshToken)
  ) {
    throw new AppError(INVALID_REFRESH_TOKEN_MESSAGE, 401);
  }

  const oldTokenHash = hashRefreshToken(refreshToken);

  const newRefreshToken = generateRefreshToken();
  const newTokenHash = hashRefreshToken(newRefreshToken);

  const now = new Date();

  const mongoSession = await mongoose.startSession();

  let result = null;
  let replayDetected = false;

  try {
    await mongoSession.withTransaction(
      async () => {
        // Reset state if the transaction callback is retried.
        result = null;
        replayDetected = false;

        // Atomically consume the currently active refresh token.
        const session = await Session.findOneAndUpdate(
          {
            tokenHash: oldTokenHash,
            revokedAt: null,
            expiresAt: {
              $gt: now,
            },
            absoluteExpiresAt: {
              $gt: now,
            },
          },
          [
            {
              $set: {
                tokenHash: newTokenHash,
                lastUsedAt: now,

                // Extend idle expiration without exceeding
                // the original absolute expiration.
                expiresAt: {
                  $min: [
                    {
                      $add: [now, IDLE_EXPIRY_MS],
                    },
                    "$absoluteExpiresAt",
                  ],
                },
              },
            },
          ],
          {
            new: true,
            session: mongoSession,
            updatePipeline: true,
          },
        );

        // The supplied token is not currently active.
        if (!session) {
          const history = await RefreshTokenHistory.findOne({
            tokenHash: oldTokenHash,
          }).session(mongoSession);

          if (history) {
            // Revoke only the session associated with this token.
            await Session.updateOne(
              {
                _id: history.session,
                user: history.user,
                revokedAt: null,
              },
              {
                $set: {
                  revokedAt: now,
                },
              },
              {
                session: mongoSession,
              },
            );

            replayDetected = true;
          }

          return;
        }

        // Confirm that the account still exists and is active.
        const user = await User.findOne({
          _id: session.user,
          isActive: true,
        }).session(mongoSession);

        if (!user) {
          // Revoke the session if its account is disabled.
          await Session.updateOne(
            {
              _id: session._id,
              tokenHash: newTokenHash,
              revokedAt: null,
            },
            {
              $set: {
                revokedAt: now,
              },
            },
            {
              session: mongoSession,
            },
          );

          return;
        }

        // Preserve evidence of the consumed refresh token.
        // Retain it until the original absolute expiration.
        await RefreshTokenHistory.create(
          [
            {
              session: session._id,
              user: session.user,
              tokenHash: oldTokenHash,
              consumedAt: now,
              expiresAt: session.absoluteExpiresAt,
            },
          ],
          {
            session: mongoSession,
          },
        );

        const accessToken = generateAccessToken({
          userId: user._id,
          sessionId: session._id,
        });

        result = {
          accessToken,
          refreshToken: newRefreshToken,
        };
      },
      {
        readConcern: {
          level: "snapshot",
        },
        writeConcern: {
          w: "majority",
        },
        readPreference: "primary",
      },
    );
  } finally {
    await mongoSession.endSession();
  }

  // Throw after the transaction commits so replay revocation
  // is not accidentally rolled back.
  if (replayDetected || !result) {
    throw new AppError(INVALID_REFRESH_TOKEN_MESSAGE, 401);
  }

  return result;
};

module.exports = {
  register,
  login,
  logout,
  refresh,
};
