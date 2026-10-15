import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';

export default function NotificationButton() {
  return <Link to="/admin/notifications"
    className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white px-3 sm:px-4 py-2 rounded-lg hover:from-purple-700 hover:to-pink-700 transition-all font-medium shadow-md"
    title="إشعارات الطلبات">
    <Bell size={20} />
    <span className="hidden sm:inline">إشعارات الطلبات</span>
  </Link>;
}
