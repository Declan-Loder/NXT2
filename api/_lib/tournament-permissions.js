function canOrganiseTournament(roles, isApprovedCreator = false) {
  return (
    roles.has('creator') ||
    roles.has('organiser') ||
    roles.has('superadmin') ||
    isApprovedCreator
  );
}

function canManageTournament(roles, userId, organiserId) {
  return roles.has('superadmin') || organiserId === userId;
}

module.exports = { canManageTournament, canOrganiseTournament };
