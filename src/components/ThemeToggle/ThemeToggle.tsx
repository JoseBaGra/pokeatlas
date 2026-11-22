import { useThemeStore } from '@/store/themeStore';
import { Flex, Switch } from '@chakra-ui/react';
import './ThemeToggle.scss';

export const ThemeToggle = () => {
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);

  const isDark = theme === 'dark';

  return (
    <Flex align='center' className='theme-toggle'>
      <Switch.Root size='lg' checked={isDark} onCheckedChange={toggleTheme}>
        <Switch.HiddenInput />
        <Switch.Control className='switch-control'>
          <Switch.Thumb className='switch-thumb' />
          <Switch.Indicator
            className={`switch-indicator ${isDark ? 'dark' : 'light'}`}
            fallback={<img src='/assets/icons/sun.svg' alt='Light mode' />}
          >
            <img src='/assets/icons/moon.svg' alt='Dark mode' />
          </Switch.Indicator>
        </Switch.Control>
      </Switch.Root>
    </Flex>
  );
};
