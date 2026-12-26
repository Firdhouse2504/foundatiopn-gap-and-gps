import React from 'react';
import { AuthUser } from '../services/authService';
import { StudentProfileView } from './profiles/StudentProfileView';
import { ParentProfileView } from './profiles/ParentProfileView';
import { TeacherProfileView } from './profiles/TeacherProfileView';

interface AccountProfileViewProps {
  authUser: AuthUser;
  onBackToDashboard: () => void;
  onUserUpdated: (user: AuthUser) => void;
  embedded?: boolean;
}

/**
 * Role-based profile dispatcher that renders the dedicated, isolated Profile page
 * for Student, Parent, or Class Teacher accounts.
 */
export const AccountProfileView: React.FC<AccountProfileViewProps> = ({
  authUser,
  onBackToDashboard,
  onUserUpdated,
  embedded = false,
}) => {
  if (authUser.role === 'PARENT') {
    return (
      <ParentProfileView
        authUser={authUser}
        onBackToDashboard={onBackToDashboard}
        onUserUpdated={onUserUpdated}
      />
    );
  }

  if (authUser.role === 'TEACHER') {
    return (
      <TeacherProfileView
        authUser={authUser}
        onBackToDashboard={onBackToDashboard}
        onUserUpdated={onUserUpdated}
      />
    );
  }

  return (
    <StudentProfileView
      authUser={authUser}
      embedded={embedded}
      onBackToDashboard={onBackToDashboard}
      onUserUpdated={onUserUpdated}
    />
  );
};
