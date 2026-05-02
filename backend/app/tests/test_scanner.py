import unittest
import os
from unittest.mock import patch, MagicMock

# Assuming standard execution from backend directory
from app.services.scanner_service import scanner_service

class TestScannerService(unittest.TestCase):
    
    @patch('app.services.scanner_service.os.scandir')
    @patch('app.services.scanner_service.ScannerService.scan_file')
    def test_scan_directory_fast_skips_ignored(self, mock_scan_file, mock_scandir):
        '''Test that the fast scanner cleanly ignores bad directories and scans files.'''
        # Setup mock directory entries
        mock_dir = MagicMock()
        mock_dir.is_dir.return_value = True
        mock_dir.is_file.return_value = False
        mock_dir.name = 'node_modules' # Should be ignored
        
        mock_file = MagicMock()
        mock_file.is_dir.return_value = False
        mock_file.is_file.return_value = True
        mock_file.name = 'test.py'
        mock_file.path = '/fake/test.py'
        
        mock_scandir.return_value.__enter__.return_value = [mock_dir, mock_file]
        
        # We don't actually want to hit the DB in a unit test, pass None
        scanner_service.scan_directory_fast('/fake', None)
        
        # Verify scan_file was called exactly once on our test file
        mock_scan_file.assert_called_once_with('/fake/test.py')
        
        # Check metrics tracker updated properly
        self.assertEqual(scanner_service.scan_state['scanned'], 1)
        self.assertEqual(scanner_service.scan_state['status'], 'completed')

if __name__ == '__main__':
    unittest.main()
