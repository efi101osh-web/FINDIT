"""Who owns which source file (the coverage matrix).

Every project-owned source file appears in exactly one area. Patterns are matched in order, first match wins.
`area` numbers 1 to 6 match the members in members.py.
"""

# (pattern, area). A pattern is an exact path or a path prefix ending in "/".
OWNERSHIP = [
    # ---- Area 1: backend platform and request pipeline
    ('backend/src/server.js', 1), ('backend/src/app.js', 1),
    ('backend/src/config/env.js', 1), ('backend/src/config/db.js', 1), ('backend/src/config/constants.js', 1),
    ('backend/src/middleware/cors.js', 1), ('backend/src/middleware/errorHandler.js', 1), ('backend/src/middleware/notFound.js', 1),
    ('backend/src/middleware/requestLogger.js', 1), ('backend/src/middleware/validate.js', 1), ('backend/src/middleware/rateLimiters.js', 1),
    ('backend/src/utils/ApiError.js', 1), ('backend/src/utils/configureServer.js', 1), ('backend/src/utils/lanAddresses.js', 1), ('backend/src/utils/respond.js', 1),
    ('backend/src/controllers/healthController.js', 1), ('backend/src/routes/healthRoutes.js', 1), ('backend/src/routes/index.js', 1),
    ('backend/src/models/index.js', 1), ('backend/src/services/index.js', 1),
    ('backend/scripts/checkDatabase.js', 1), ('backend/scripts/generateSecret.js', 1), ('backend/scripts/testWithDatabase.js', 1),
    ('backend/scripts/seedDemo.js', 1), ('backend/src/services/demoDataService.js', 1),

    # ---- Area 2: accounts and security (server, phone, dashboard sign-in)
    ('backend/src/models/User.js', 2), ('backend/src/services/authService.js', 2), ('backend/src/services/passwordService.js', 2),
    ('backend/src/services/tokenService.js', 2), ('backend/src/services/userService.js', 2), ('backend/src/services/adminSeedService.js', 2),
    ('backend/src/validators/fields.js', 2), ('backend/src/validators/authValidators.js', 2), ('backend/src/validators/userValidators.js', 2),
    ('backend/src/middleware/authenticate.js', 2), ('backend/src/middleware/authorize.js', 2),
    ('backend/src/controllers/authController.js', 2), ('backend/src/controllers/userController.js', 2),
    ('backend/src/routes/authRoutes.js', 2), ('backend/src/routes/userRoutes.js', 2), ('backend/scripts/seedAdmin.js', 2),
    ('mobile-app/src/context/AuthContext.js', 2), ('mobile-app/src/api/client.js', 2), ('mobile-app/src/api/config.js', 2), ('mobile-app/src/api/ApiError.js', 2),
    ('mobile-app/src/api/tokenStore.js', 2), ('mobile-app/src/api/authApi.js', 2), ('mobile-app/src/api/systemApi.js', 2),
    ('mobile-app/src/screens/WelcomeScreen.js', 2), ('mobile-app/src/screens/LoginScreen.js', 2), ('mobile-app/src/screens/RegisterScreen.js', 2),
    ('mobile-app/src/screens/ProfileScreen.js', 2), ('mobile-app/src/screens/EditProfileScreen.js', 2), ('mobile-app/src/screens/ChangePasswordScreen.js', 2),
    ('mobile-app/src/utils/validation.js', 2),
    ('admin-dashboard/src/api/client.js', 2), ('admin-dashboard/src/context/AuthContext.jsx', 2), ('admin-dashboard/src/pages/LoginPage.jsx', 2),

    # ---- Area 3: reports and search on the server, photos, campus places, and the phone's report data layer
    ('backend/src/models/Item.js', 3), ('backend/src/services/itemService.js', 3), ('backend/src/services/itemSearch.js', 3),
    ('backend/src/services/statusRules.js', 3), ('backend/src/services/imageService.js', 3),
    ('backend/src/validators/itemValidators.js', 3), ('backend/src/controllers/itemController.js', 3), ('backend/src/controllers/uploadController.js', 3),
    ('backend/src/controllers/metaController.js', 3), ('backend/src/routes/itemRoutes.js', 3), ('backend/src/routes/uploadRoutes.js', 3),
    ('backend/src/utils/serializers.js', 3), ('backend/src/config/campusLocations.js', 3), ('backend/scripts/checkPhotos.js', 3),
    ('mobile-app/src/api/itemsApi.js', 3), ('mobile-app/src/api/uploadApi.js', 3), ('mobile-app/src/api/metaApi.js', 3),
    ('mobile-app/src/utils/itemValidation.js', 3), ('mobile-app/src/utils/place.js', 3), ('mobile-app/src/utils/photos.js', 3),

    # ---- Area 4: reports on the phone (screens, form components, hooks)
    ('mobile-app/src/screens/HomeScreen.js', 4), ('mobile-app/src/screens/SearchScreen.js', 4), ('mobile-app/src/screens/ItemDetailsScreen.js', 4),
    ('mobile-app/src/screens/MyReportsScreen.js', 4), ('mobile-app/src/screens/ReportScreen.js', 4), ('mobile-app/src/screens/EditReportScreen.js', 4),
    ('mobile-app/src/components/ReportForm.js', 4), ('mobile-app/src/components/PhotoField.js', 4), ('mobile-app/src/components/SelectField.js', 4),
    ('mobile-app/src/components/DateField.js', 4), ('mobile-app/src/components/ChoiceChips.js', 4), ('mobile-app/src/components/Chip.js', 4),
    ('mobile-app/src/components/SwitchRow.js', 4), ('mobile-app/src/components/ItemCard.js', 4),
    ('mobile-app/src/hooks/useReportForm.js', 4), ('mobile-app/src/hooks/useOptions.js', 4),

    # ---- Area 5: claims and administration (server claim workflow, phone claim screens, dashboard pages)
    ('backend/src/models/Claim.js', 5), ('backend/src/services/claimService.js', 5), ('backend/src/validators/claimValidators.js', 5),
    ('backend/src/controllers/claimController.js', 5), ('backend/src/routes/claimRoutes.js', 5),
    ('backend/src/services/adminService.js', 5), ('backend/src/validators/adminValidators.js', 5), ('backend/src/controllers/adminController.js', 5),
    ('backend/src/routes/adminRoutes.js', 5),
    ('mobile-app/src/api/claimsApi.js', 5), ('mobile-app/src/utils/claimValidation.js', 5),
    ('mobile-app/src/screens/ClaimScreen.js', 5), ('mobile-app/src/screens/MyClaimsScreen.js', 5),
    ('admin-dashboard/src/api/adminApi.js', 5), ('admin-dashboard/src/pages/ClaimsPage.jsx', 5), ('admin-dashboard/src/pages/ReportsPage.jsx', 5),
    ('admin-dashboard/src/pages/UsersPage.jsx', 5),
    ('admin-dashboard/src/components/ClaimDetail.jsx', 5), ('admin-dashboard/src/components/ReportDetail.jsx', 5),
    ('admin-dashboard/src/components/ReportsTable.jsx', 5), ('admin-dashboard/src/components/ActionDialog.jsx', 5),

    # ---- Area 6: front-end foundations (phone shell, navigation, look; dashboard shell, shared parts, styling)
    ('mobile-app/App.js', 6), ('mobile-app/index.js', 6), ('mobile-app/src/navigation/', 6), ('mobile-app/src/theme/', 6),
    ('mobile-app/src/components/Button.js', 6), ('mobile-app/src/components/Screen.js', 6), ('mobile-app/src/components/StateViews.js', 6),
    ('mobile-app/src/components/TextField.js', 6), ('mobile-app/src/components/Notice.js', 6), ('mobile-app/src/components/Logo.js', 6),
    ('mobile-app/src/components/StatusBadge.js', 6), ('mobile-app/src/utils/labels.js', 6), ('mobile-app/src/utils/format.js', 6),
    ('admin-dashboard/index.html', 6), ('admin-dashboard/vite.config.js', 6), ('admin-dashboard/src/main.jsx', 6), ('admin-dashboard/src/App.jsx', 6),
    ('admin-dashboard/src/components/Layout.jsx', 6), ('admin-dashboard/src/components/Badge.jsx', 6), ('admin-dashboard/src/components/ChartCanvas.jsx', 6),
    ('admin-dashboard/src/components/Notice.jsx', 6), ('admin-dashboard/src/components/Pagination.jsx', 6), ('admin-dashboard/src/components/StatCard.jsx', 6),
    ('admin-dashboard/src/pages/OverviewPage.jsx', 6), ('admin-dashboard/src/context/OptionsContext.jsx', 6), ('admin-dashboard/src/utils/', 6), ('admin-dashboard/src/styles/', 6),
]


def owner_of(path):
    """Return the area (1 to 6) that owns this file, or None."""
    for pattern, area in OWNERSHIP:
        if pattern.endswith('/'):
            if path.startswith(pattern):
                return area
        elif path == pattern:
            return area
    return None
